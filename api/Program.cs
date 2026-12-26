using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!));
builder.Services.AddDbContext<Db>(o => o.UseSqlServer(builder.Configuration.GetConnectionString("Default")));
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = key,

            ValidateIssuer = false,
            ValidateAudience = false,

            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    }); 
builder.Services.AddAuthorization();
var app = builder.Build();
using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<Db>().Database.EnsureCreated();
app.UseAuthentication();
app.UseAuthorization();

var hasher = new PasswordHasher<User>();
int Uid(ClaimsPrincipal p) => int.Parse(p.FindFirstValue("uid")!);
IQueryable<Project> Mine(Db db, ClaimsPrincipal p)
{
    var uid = Uid(p);
    return db.Projects.Where(x => x.Members.Any(m => m.Id == uid));
}
IResult Session(User u) => Results.Ok(new { user = u, token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
{
    Subject = new ClaimsIdentity([new Claim("uid", u.Id.ToString())]),
    Expires = DateTime.UtcNow.AddHours(8),
    SigningCredentials = new(key, SecurityAlgorithms.HmacSha256)
}) });
string? Check(TaskInput i, Project pr) =>
    string.IsNullOrWhiteSpace(i.Title) ? "Title is required."
    : !new[] { "To Do", "In Progress", "Done" }.Contains(i.Status) || !new[] { "Low", "Medium", "High" }.Contains(i.Priority) ? "Invalid status or priority."
    : i.AssigneeId != null && !pr.Members.Any(m => m.Id == i.AssigneeId) ? "Assignee must be a project member." : null;
void Apply(TaskItem t, TaskInput i) =>
    (t.Title, t.Description, t.Status, t.Priority, t.DueDate, t.AssigneeId) = (i.Title, i.Description, i.Status, i.Priority, i.DueDate, i.AssigneeId);

app.MapPost("/api/register", async (Cred c, Db db) =>
{
    var email = c.Email?.Trim().ToLower() ?? "";
    if (string.IsNullOrWhiteSpace(c.Name) ||
    !email.Contains('@') ||
    string.IsNullOrEmpty(c.Password) ||
    c.Password.Length < 8 ||
    !c.Password.Any(char.IsUpper) ||
    !c.Password.Any(char.IsLower) ||
    !c.Password.Any(char.IsDigit))
        return Results.BadRequest("Enter a name, a valid email and a password of 6+ characters.");
    if (await db.Users.AnyAsync(u => u.Email == email)) return Results.Conflict("Email already registered.");
    var user = new User { Name = c.Name.Trim(), Email = email };
    user.Password = hasher.HashPassword(user, c.Password!);
    db.Add(user);
    await db.SaveChangesAsync();
    return Session(user);
});
app.MapPost("/api/login", async (Cred c, Db db) =>
{
    var email = c.Email?.Trim().ToLower();
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
    return user != null && hasher.VerifyHashedPassword(user, user.Password, c.Password ?? "") != PasswordVerificationResult.Failed
        ? Session(user) : Results.BadRequest("Wrong email or password.");
});

var api = app.MapGroup("/api").RequireAuthorization();

api.MapGet("/projects", (Db db, ClaimsPrincipal p) =>
    Mine(db, p).Include(x => x.Members).Include(x => x.Tasks).ThenInclude(t => t.Comments).AsSplitQuery().ToListAsync());

api.MapPost("/projects", async (ProjectInput i, Db db, ClaimsPrincipal p) =>
{
    if (string.IsNullOrWhiteSpace(i.Name)) return Results.BadRequest("Name is required.");
    var me = (await db.Users.FindAsync(Uid(p)))!;
    db.Add(new Project { Name = i.Name, Description = i.Description, OwnerId = me.Id, Members = [me] });
    await db.SaveChangesAsync();
    return Results.NoContent();
});
api.MapPut("/projects/{id}", async (int id, ProjectInput i, Db db, ClaimsPrincipal p) =>
{
    var uid = Uid(p);

    var pr = await db.Projects
        .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == uid);

    if (pr == null)
        return Results.NotFound("Project not found or you are not the owner.");

    if (string.IsNullOrWhiteSpace(i.Name))
        return Results.BadRequest("Project name is required.");

    pr.Name = i.Name.Trim();
    pr.Description = i.Description;

    await db.SaveChangesAsync();

    return Results.NoContent();
});
api.MapDelete("/projects/{id}", async (int id, Db db, ClaimsPrincipal p) =>
{
    var uid = Uid(p);
    var count = await db.Projects.Where(x => x.Id == id && x.OwnerId == uid).ExecuteDeleteAsync();
    return count > 0 ? Results.NoContent() : Results.BadRequest("Only the owner can delete this project.");
});
api.MapPost("/projects/{id}/members", async (int id, TextInput input, Db db, ClaimsPrincipal p) =>
{
    var uid = Uid(p);

    var pr = await db.Projects
        .Include(x => x.Members)
        .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == uid);

    if (pr == null)
        return Results.NotFound("Project not found or you are not the owner.");

    var email = input.Value?.Trim().ToLower();

    if (string.IsNullOrWhiteSpace(email))
        return Results.BadRequest("Email is required.");

    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);

    if (user == null)
        return Results.BadRequest("That person must register first.");

    if (!pr.Members.Any(m => m.Id == user.Id))
        pr.Members.Add(user);

    await db.SaveChangesAsync();

    return Results.NoContent();
});

api.MapPost("/projects/{id}/tasks", async (int id, TaskInput i, Db db, ClaimsPrincipal p) =>
{
    var pr = await Mine(db, p).Include(x => x.Members).FirstOrDefaultAsync(x => x.Id == id);
    if (pr == null) return Results.NotFound();
    if (Check(i, pr) is { } error) return Results.BadRequest(error);
    var task = new TaskItem { ProjectId = id };
    Apply(task, i);
    db.Add(task);
    await db.SaveChangesAsync();
    return Results.NoContent();
});
api.MapPut("/tasks/{id}", async (int id, TaskInput i, Db db, ClaimsPrincipal p) =>
{
    var pr = await Mine(db, p).Include(x => x.Members).Include(x => x.Tasks).FirstOrDefaultAsync(x => x.Tasks.Any(t => t.Id == id));
    if (pr == null) return Results.NotFound();
    if (Check(i, pr) is { } error) return Results.BadRequest(error);
    Apply(pr.Tasks.First(t => t.Id == id), i);
    await db.SaveChangesAsync();
    return Results.NoContent();
});
api.MapDelete("/tasks/{id}", async (int id, Db db, ClaimsPrincipal p) =>
{
    var mine = Mine(db, p);

    var deleted = await db.Tasks
        .Where(t => t.Id == id && mine.Any(x => x.Id == t.ProjectId))
        .ExecuteDeleteAsync();

    return deleted > 0
        ? Results.NoContent()
        : Results.NotFound("Task not found or you don't have permission.");
});
api.MapPost("/tasks/{id}/comments", async (int id, TextInput input, Db db, ClaimsPrincipal p) =>
{
    if (string.IsNullOrWhiteSpace(input.Value) || !await Mine(db, p).AnyAsync(x => x.Tasks.Any(t => t.Id == id)))
        return Results.BadRequest("Comment could not be added.");
    var me = (await db.Users.FindAsync(Uid(p)))!;
    db.Add(new Comment { TaskItemId = id, Author = me.Name, Text = input.Value });
    await db.SaveChangesAsync();
    return Results.NoContent();
});

app.Run("http://localhost:5000");

class Db(DbContextOptions<Db> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<Comment> Comments => Set<Comment>();
    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Project>().HasMany(p => p.Members).WithMany();
        m.Entity<User>().HasIndex(u => u.Email).IsUnique();
    }
}
class User
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    [JsonIgnore] public string Password { get; set; } = "";
}
class Project
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public int OwnerId { get; set; }
    public List<User> Members { get; set; } = [];
    public List<TaskItem> Tasks { get; set; } = [];
}
class TaskItem
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string Status { get; set; } = "To Do";
    public string Priority { get; set; } = "Medium";
    public DateOnly? DueDate { get; set; }
    public int? AssigneeId { get; set; }
    public List<Comment> Comments { get; set; } = [];
}
class Comment
{
    public int Id { get; set; }
    public int TaskItemId { get; set; }
    public string Author { get; set; } = "";
    public string Text { get; set; } = "";
}
record Cred(string? Name, string? Email, string? Password);
record ProjectInput(string Name, string? Description);
record TaskInput(string Title, string? Description, string Status, string Priority, DateOnly? DueDate, int? AssigneeId);
record TextInput(string? Value);
