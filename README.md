# TaskFlow – Full-Stack Project Management Platform

A modern project management application built with **React, ASP.NET Core Web API, and SQL Server**. TaskFlow helps teams organize projects, assign tasks, track progress, and collaborate in one place.

## Features

- **Authentication:** User registration and login with JWT authentication and securely hashed passwords.
- **Project Management:** Create, edit, and manage projects.
- **Team Collaboration:** Add registered users to projects using their email addresses.
- **Task Management:** Create, edit, delete, assign, and organize tasks.
- **Kanban Board:** Track tasks across To Do, In Progress, and Done columns.
- **Task Priorities:** Set priorities and due dates.
- **Comments:** Collaborate through task comments.
- **Dashboard & Analytics:** View project progress and task statistics.
- **Responsive UI:** Modern dashboard interface designed for different screen sizes.
- **Authorization:** Project ownership restrictions protect project management operations.

## Screenshots

### 1. Login
![TaskFlow Login](screenshots/login.png)

### 2. Registration
![TaskFlow Registration](screenshots/register.png)

### 3. Dashboard
![TaskFlow Dashboard](screenshots/dashboard.png)

### 4. Project Management
![TaskFlow Projects](screenshots/projects.png)

### 5. Add New Task
![TaskFlow Add Task](screenshots/add-task.png)

### 6. Kanban Board
![TaskFlow Kanban Board](screenshots/kanban-board.png)

### 7. Team Members
![TaskFlow Team Members](screenshots/team-members.png)

### 8. Dashboard After Task Completion
![TaskFlow Completed Dashboard](screenshots/dashboard-completed.png)

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite |
| Backend | C#, ASP.NET Core Web API (.NET 10) |
| Database | Microsoft SQL Server Express |
| ORM | Entity Framework Core |
| Authentication | JWT, Password Hashing |
| Styling | CSS |

## Project Structure

```text
TaskFlow/
├── api/
│   ├── Program.cs
│   ├── TaskFlow.Api.csproj
│   └── appsettings.json
│
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Install the following before running the application:

- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js 24 or 26](https://nodejs.org/)
- [SQL Server Express](https://www.microsoft.com/en-us/sql-server/sql-server-downloads)

### 1. Clone the Repository

```bash
git clone https://github.com/namansharma272005-ctrl/TaskFlow.git
cd TaskFlow
```

### 2. Configure the Backend

Open a terminal in the project root:

```bash
cd api
```

Configure the SQL Server connection string in `appsettings.json` if your SQL Server instance is different from `.\SQLEXPRESS`.

Configure the JWT signing key using .NET User Secrets:

```bash
dotnet user-secrets init
dotnet user-secrets set "Jwt:Key" "YOUR_LONG_RANDOM_SECRET_KEY"
```

Replace the placeholder with your own secure secret. Never commit JWT signing keys or other secrets to GitHub.

Run the API:

```bash
dotnet run
```

The API runs at:

`http://localhost:5000`

The TaskFlow database is created automatically on first startup using Entity Framework Core `EnsureCreated()`.

### 3. Run the Frontend

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the frontend in your browser:

`http://localhost:5173`

### 4. Test the Application

1. Register two user accounts.
2. Log in with the first account.
3. Create a project.
4. Add the second user as a project member using their registered email.
5. Create tasks with priorities, assignees, and due dates.
6. Move tasks across the Kanban board.
7. Add comments and explore the dashboard, search, and filters.

## Future Improvements

- EF Core database migrations.
- Touch-friendly drag-and-drop on mobile devices.
- Timeline and Gantt-style project views.
- Subtasks and file attachments.
- Additional collaboration and reporting features.

## Author

**Naman Sharma**

B.E. Computer Science and Engineering

GitHub: [@namansharma272005-ctrl](https://github.com/namansharma272005-ctrl)

---

*TaskFlow is a portfolio project developed to demonstrate full-stack web development, REST API design, database integration, authentication, and collaborative application development.*