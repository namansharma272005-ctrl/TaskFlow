# TaskFlow

Needs: .NET 10 SDK, SQL Server Express, Node.js 24 or 26.

## 1. API
    cd api
    dotnet run
Runs on http://localhost:5000 and creates the TaskFlow database on first start.
If your SQL Server is not `.\SQLEXPRESS`, or to set your own JWT key, edit `appsettings.json`.

## 2. Frontend (second terminal)
    cd client
    npm install
    npm run dev
Open http://localhost:5173

## 3. Test
Register two users. As the first, create a project, add the second by email,
add a task with an assignee and due date, drag it to Done, and post a comment.
Then try search, the filters, and a narrow browser window.

## Not included yet
EF migrations (the database is created with EnsureCreated, so delete it if you change a model),
touch drag-and-drop (on phones, change status inside the task),
and the reference extras: charts, timeline, subtasks, attachments.
