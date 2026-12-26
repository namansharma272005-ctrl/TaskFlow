import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink, Link, useParams, useNavigate } from "react-router";
import axios from "axios";
import "./styles.css";

const api = axios.create({ baseURL: "/api" });
api.interceptors.request.use(c => {
  if (localStorage.token) c.headers.Authorization = `Bearer ${localStorage.token}`;
  return c;
});
const logout = () => { localStorage.removeItem("token"); location.href = "/"; };
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401) logout();
  return Promise.reject(e);
});

const STATUSES = ["To Do", "In Progress", "Done"];
const PRIORITIES = ["Low", "Medium", "High"];
const today = new Date().toLocaleDateString("en-CA");
const late = t => t.dueDate && t.dueDate < today && t.status !== "Done";
const formData = e => Object.fromEntries(new FormData(e.target));
const options = values => values.map(x => <option key={x} value={x}>{x}</option>);

function Toast({ message, type = "success", onClose }) {
  useEffect(() => { if (message) { const t = setTimeout(onClose, 3200); return () => clearTimeout(t); } }, [message, onClose]);
  if (!message) return null;
  return <div className={`toast ${type}`} role="status"><span>{type === "success" ? "✓" : "!"}</span>{message}<button onClick={onClose}>×</button></div>;
}

function Modal({ title, children, close, wide = false }) {
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
    <section className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true">
      <div className="modal-head"><div><span className="eyebrow">TASKFLOW WORKSPACE</span><h2>{title}</h2></div><button className="icon-btn" onClick={close} aria-label="Close">×</button></div>
      {children}
    </section>
  </div>;
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState("login"), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const { data } = await api.post(`/${mode}`, formData(e));
      localStorage.token = data.token; onLogin();
    } catch (err) { setError(err.response?.data || "Unable to sign in. Please try again."); }
    finally { setBusy(false); }
  };
  return <div className="auth-screen"><div className="auth-art"><div className="brand-mark">T</div><span className="eyebrow">PLAN · TRACK · DELIVER</span><h1>Make teamwork<br/>feel effortless.</h1><p>Bring your projects, people and progress together in one calm workspace.</p><div className="auth-orbit"><span>✓</span><span>↗</span><span>✦</span></div></div>
    <form className="auth-card" onSubmit={submit}><div className="brand small"><span className="brand-mark">T</span> TaskFlow</div><span className="eyebrow">{mode === "login" ? "WELCOME BACK" : "GET STARTED"}</span><h2>{mode === "login" ? "Sign in to your workspace" : "Create your account"}</h2><p className="muted">Your next productive day starts here.</p>
      {mode === "register" && <label>Full name<input name="name" placeholder="Your name" required autoComplete="name"/></label>}
      <label>Email address<input name="email" type="email" placeholder="you@example.com" required autoComplete="email"/></label>
      <label>Password<input name="password" type="password" placeholder="At least 6 characters" minLength={6} required autoComplete={mode === "login" ? "current-password" : "new-password"}/></label>
      {error && <p className="error-text">{error}</p>}<button className="primary full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in →" : "Create account →"}</button>
      <p className="auth-switch">{mode === "login" ? "New to TaskFlow?" : "Already have an account?"} <button type="button" className="text-btn" onClick={() => {setMode(mode === "login" ? "register" : "login");setError("");}}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
    </form></div>;
}

function Donut({ tasks }) {
  const counts = STATUSES.map(s => tasks.filter(t => t.status === s).length);
  const total = counts.reduce((a,b)=>a+b,0);
  const pct = total ? counts.map(n => n / total * 100) : [0,0,0];
  const a = pct[0], b = a + pct[1];
  return <div className="donut-wrap"><div className="donut" style={{background: total ? `conic-gradient(#8b7cf6 0 ${a}%, #35b9a4 ${a}% ${b}%, #d7dce8 ${b}% 100%)` : "#e9edf5"}}><div className="donut-hole"><strong>{total}</strong><span>total tasks</span></div></div>
    <div className="legend">{STATUSES.map((s,i)=><div key={s}><i className={`dot dot-${i}`}/><span>{s}</span><b>{counts[i]}</b></div>)}</div></div>;
}

function Dashboard({ projects }) {
  const tasks = projects.flatMap(p => p.tasks || []);
  const done = tasks.filter(t=>t.status==="Done").length;
  const upcoming = tasks.filter(t=>t.dueDate && t.status!=="Done").sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,5);
  const stats = [
    ["Projects", projects.length, "◫", "Across your workspace"],
    ["Total tasks", tasks.length, "▤", "Work items created"],
    ["Completed", `${tasks.length ? Math.round(done/tasks.length*100) : 0}%`, "✓", `${done} tasks finished`],
    ["Overdue", tasks.filter(late).length, "◷", "Need your attention"]
  ];
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">WORKSPACE OVERVIEW</span><h1>Good to see you again <span className="wave">✦</span></h1><p className="muted">Here’s what’s happening across your projects.</p></div><span className="date-pill">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</span></div>
    <div className="stats-grid">{stats.map(([label,value,icon,sub],i)=><div className="stat-card" key={label}><div className={`stat-icon stat-${i}`}>{icon}</div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>)}</div>
    <div className="dashboard-grid"><section className="panel progress-panel"><div className="section-head"><div><span className="eyebrow">YOUR WORK</span><h2>Project progress</h2></div><span className="count-pill">{projects.length} projects</span></div>
      {projects.length ? projects.map(p=>{const total=p.tasks.length, complete=p.tasks.filter(t=>t.status==="Done").length, percent=total?Math.round(complete/total*100):0;return <Link className="project-progress" to={`/projects/${p.id}`} key={p.id}><div className="project-line"><span className="project-symbol">{p.name.slice(0,1).toUpperCase()}</span><div className="project-label"><b>{p.name}</b><small>{total} tasks · {complete} completed</small></div><strong>{percent}%</strong></div><div className="progress-track"><span style={{width:`${percent}%`}}/></div></Link>}) : <Empty title="No projects yet" text="Create a project to start organizing your work."/>}
    </section><section className="panel"><div className="section-head"><div><span className="eyebrow">TASK BREAKDOWN</span><h2>Task status</h2></div></div><Donut tasks={tasks}/></section></div>
    <section className="panel deadlines"><div className="section-head"><div><span className="eyebrow">STAY ON TRACK</span><h2>Upcoming deadlines</h2></div><span className="count-pill">{upcoming.length} upcoming</span></div>
      {upcoming.length ? upcoming.map(t=><Link className="deadline-row" key={t.id} to={`/projects/${t.projectId}`}><span className="deadline-icon">◷</span><div><b>{t.title}</b><small>{projects.find(p=>p.id===t.projectId)?.name || "Project"}</small></div><time className={late(t)?"late":""}>{new Date(`${t.dueDate}T00:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</time></Link>) : <Empty title="Nothing due soon" text="Tasks with due dates will appear here."/>}
    </section>
  </div>;
}

function Empty({title,text}) { return <div className="empty"><span>✦</span><b>{title}</b><p>{text}</p></div>; }

function ProjectModal({project, save, close}) {
  return <Modal title={project ? "Edit project" : "Create a project"} close={close}><form onSubmit={e=>{e.preventDefault();save(formData(e));}} className="form-stack">
    <label>Project name<input name="name" defaultValue={project?.name||""} placeholder="e.g. Website redesign" required autoFocus/></label>
    <label>Description<textarea name="description" rows="4" defaultValue={project?.description||""} placeholder="What is this project about?"/></label>
    <div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary">{project?"Save changes":"Create project"}</button></div>
  </form></Modal>;
}

function MemberModal({project, add, close}) {
  return <Modal title="Add a team member" close={close}><p className="muted modal-intro">Invite someone who already has a TaskFlow account using their registered email address.</p><form className="form-stack" onSubmit={e=>{e.preventDefault();add(formData(e).value);}}><label>Member email<input name="value" type="email" placeholder="teammate@example.com" required autoFocus/></label><div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary">Add member</button></div></form><div className="member-note">Members can view this project and collaborate on its tasks.</div></Modal>;
}

function TaskModal({task,members,projectId,run,close,notify}) {
  const save=async e=>{e.preventDefault();const f=formData(e);const body={...f,dueDate:f.dueDate||null,assigneeId:Number(f.assigneeId)||null};await run(task.id?api.put(`/tasks/${task.id}`,body):api.post(`/projects/${projectId}/tasks`,body));notify(task.id?"Task updated":"Task created");close();};
  const comment=async e=>{e.preventDefault();const el=e.target;await run(api.post(`/tasks/${task.id}/comments`,formData(e)));el.reset();notify("Comment added");};
  const remove=async()=>{if(!confirm("Delete this task?"))return;await run(api.delete(`/tasks/${task.id}`));notify("Task deleted");close();};
  return <Modal title={task.id?"Task details":"Create a task"} close={close} wide><div className="task-modal-grid"><form onSubmit={save} className="form-stack"><label>Task title<input name="title" defaultValue={task.title||""} required autoFocus placeholder="What needs to be done?"/></label><label>Description<textarea name="description" rows="4" defaultValue={task.description||""} placeholder="Add more details…"/></label><div className="two-fields"><label>Status<select name="status" defaultValue={task.status||"To Do"}>{options(STATUSES)}</select></label><label>Priority<select name="priority" defaultValue={task.priority||"Medium"}>{options(PRIORITIES)}</select></label></div><div className="two-fields"><label>Due date<input type="date" name="dueDate" defaultValue={task.dueDate||""}/></label><label>Assignee<select name="assigneeId" defaultValue={task.assigneeId||""}><option value="">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div><div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button>{task.id&&<button type="button" className="danger ghost-danger" onClick={remove}>Delete</button>}<button className="primary">Save task</button></div></form>
    <aside className="comments-pane"><h3>Discussion</h3>{task.id?(task.comments||[]).length?(task.comments||[]).map(c=><div className="comment" key={c.id}><span className="avatar">{(c.author||"?").slice(0,1).toUpperCase()}</span><div><b>{c.author}</b><p>{c.text}</p></div></div>):<p className="muted">No comments yet. Start the conversation.</p>:<p className="muted">Save this task first to start a discussion.</p>}
      {task.id&&<form onSubmit={comment} className="comment-form"><input name="value" placeholder="Write a comment…" required/><button className="primary">Send</button></form>}</aside></div></Modal>;
}

function ProjectPage({projects,reload,notify}) {
  const {id}=useParams(),navigate=useNavigate();
  const [tab,setTab]=useState("Overview"),[search,setSearch]=useState(""),[status,setStatus]=useState(""),[priority,setPriority]=useState("");
  const [task,setTask]=useState(null),[projectModal,setProjectModal]=useState(false),[memberModal,setMemberModal]=useState(false);
  const project=projects.find(p=>p.id===Number(id));
  if(!project)return <Empty title="Project not found" text="This project may have been deleted or is not available." />;
  const run=async request=>{await request;await reload();};
  const addTask=()=>setTask({title:"",status:"To Do",priority:"Medium",comments:[]});
  const saveProject=async data=>{await run(api.put(`/projects/${id}`,data));setProjectModal(false);notify("Project updated");};
  const addMember=async email=>{await run(api.post(`/projects/${id}/members`,{value:email}));setMemberModal(false);notify("Team member added");};
  const removeProject=async()=>{if(!confirm("Delete this project and its tasks?"))return;await api.delete(`/projects/${id}`);await reload();navigate("/");notify("Project deleted");};
  const shown=project.tasks.filter(t=>t.title.toLowerCase().includes(search.toLowerCase())&&(!priority||t.priority===priority));
  const counts=STATUSES.map(s=>({name:s,count:project.tasks.filter(t=>t.status===s).length}));
  const members=project.members||[];
  const move=async(t,s)=>{if(t.status===s)return;await run(api.put(`/tasks/${t.id}`,{...t,status:s}));notify(`Moved to ${s}`);};
  return <div className="page">
    <div className="project-heading"><div><span className="eyebrow">PROJECT WORKSPACE</span><h1>{project.name}</h1><p className="muted">{project.description||"No project description yet."}</p></div><div className="heading-actions"><button className="secondary" onClick={()=>setProjectModal(true)}>✎ Edit</button><button className="primary" onClick={addTask}>＋ New task</button><button className="icon-btn" title="Delete project" onClick={removeProject}>•••</button></div></div>
    <div className="project-meta"><span>◉ {members.length} team {members.length===1?"member":"members"}</span><span>▤ {project.tasks.length} tasks</span><span>✓ {project.tasks.filter(t=>t.status==="Done").length} completed</span></div>
    <nav className="tabs">{["Overview","Board","Members"].map(t=><button key={t} className={tab===t?"tab active-tab":"tab"} onClick={()=>setTab(t)}>{t}{t==="Members"&&<span>{members.length}</span>}</button>)}</nav>
    {tab==="Overview"&&<div className="project-overview"><section className="panel"><div className="section-head"><div><span className="eyebrow">PROJECT HEALTH</span><h2>Progress overview</h2></div></div><Donut tasks={project.tasks}/></section><section className="panel"><div className="section-head"><div><span className="eyebrow">WORK SUMMARY</span><h2>Task status</h2></div></div>{counts.map((x,i)=><div className="summary-line" key={x.name}><div><span className={`dot dot-${i}`}/>{x.name}<b>{x.count}</b></div><div className="progress-track"><span style={{width:`${project.tasks.length?x.count/project.tasks.length*100:0}%`}}/></div></div>)}</section><section className="panel overview-members"><div className="section-head"><div><span className="eyebrow">COLLABORATION</span><h2>Team members</h2></div><button className="text-btn" onClick={()=>setTab("Members")}>View all →</button></div><MemberList members={members}/></section></div>}
    {tab==="Board"&&<><div className="board-toolbar"><div className="search-box"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search tasks…"/></div><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{options(STATUSES)}</select><select value={priority} onChange={e=>setPriority(e.target.value)}><option value="">All priorities</option>{options(PRIORITIES)}</select><button className="primary" onClick={addTask}>＋ Add task</button></div><div className="board">{STATUSES.filter(s=>!status||s===status).map((s,i)=>{const list=shown.filter(t=>t.status===s);return <section className="board-column" key={s} onDragOver={e=>e.preventDefault()} onDrop={e=>{const tid=Number(e.dataTransfer.getData("text/plain"));const t=project.tasks.find(x=>x.id===tid);if(t)move(t,s);}}><div className="column-head"><span className={`column-dot dot-${i}`}/><h3>{s}</h3><span className="column-count">{list.length}</span><button className="mini-add" onClick={()=>setTask({title:"",status:s,priority:"Medium",comments:[]})}>＋</button></div>{list.map(t=><article className="task-card" key={t.id} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",String(t.id))} onClick={()=>setTask(t)}><div className="task-card-top"><span className={`priority priority-${t.priority.toLowerCase()}`}>{t.priority}</span>{late(t)&&<span className="overdue-label">Overdue</span>}</div><b>{t.title}</b>{t.description&&<p>{t.description}</p>}<div className="task-card-foot"><span>◷ {t.dueDate||"No deadline"}</span><span>▤ {(t.comments||[]).length}</span></div></article>)}{!list.length&&<div className="column-empty">Drop tasks here or add a new one.</div>}</section>})}</div></>}
    {tab==="Members"&&<section className="panel members-panel"><div className="section-head"><div><span className="eyebrow">COLLABORATE</span><h2>People on this project</h2><p className="muted">Manage the people who can access this workspace.</p></div><button className="primary" onClick={()=>setMemberModal(true)}>＋ Add member</button></div><MemberList members={members} expanded project={project}/></section>}
    {task&&<TaskModal task={task} members={members} projectId={id} run={run} notify={notify} close={()=>setTask(null)}/>}
    {projectModal&&<ProjectModal project={project} save={saveProject} close={()=>setProjectModal(false)}/>}
    {memberModal&&<MemberModal project={project} add={addMember} close={()=>setMemberModal(false)}/>}
  </div>;
}

function MemberList({members,expanded=false,project}) {
  if(!members.length)return <Empty title="No team members" text="Add registered users to collaborate on this project."/>;
  return <div className={expanded?"member-grid":"member-list"}>{members.map(m=>{const assigned=project?.tasks?.filter(t=>t.assigneeId===m.id).length||0;return <div className="member-row" key={m.id}><span className="avatar">{m.name.slice(0,1).toUpperCase()}</span><div><b>{m.name}</b><small>{m.email}</small></div>{expanded&&<span className="member-workload">{assigned} assigned {assigned===1?"task":"tasks"}</span>}</div>})}</div>;
}

function App() {
  const [authed,setAuthed]=useState(!!localStorage.token),[projects,setProjects]=useState(null),[modal,setModal]=useState(false),[toast,setToast]=useState(null);
  const notify=(message,type="success")=>setToast({message,type});
  const reload=()=>api.get("/projects").then(r=>setProjects(r.data)).catch(()=>setProjects([]));
  useEffect(()=>{if(authed)reload();},[authed]);
  if(!authed)return <><Auth onLogin={()=>setAuthed(true)}/><Toast message={toast?.message} type={toast?.type} onClose={()=>setToast(null)}/></>;
  if(!projects)return <div className="loading-screen"><span className="spinner"/>Loading your workspace…</div>;
  const tasks=projects.flatMap(p=>p.tasks);
  const createProject=async data=>{await api.post("/projects",data);await reload();setModal(false);notify("Project created");};
  return <div className="app-shell"><aside className="sidebar"><Link to="/" className="brand"><span className="brand-mark">T</span><span>TaskFlow</span></Link><div className="workspace-chip"><span className="workspace-avatar">W</span><span><b>My workspace</b><small>Personal workspace</small></span><span className="chevron">⌄</span></div>
    <span className="nav-caption">WORKSPACE</span><NavLink to="/" end className={({isActive})=>`nav-link ${isActive?"active":""}`}><span>▦</span>Dashboard</NavLink><NavLink to="/#projects" className="nav-link"><span>▣</span>All projects</NavLink><NavLink to="/#tasks" className="nav-link"><span>☑</span>My tasks <small>{tasks.length}</small></NavLink>
    <span className="nav-caption project-nav-caption">YOUR PROJECTS <button onClick={()=>setModal(true)}>＋</button></span><div className="sidebar-projects">{projects.map(p=><NavLink key={p.id} to={`/projects/${p.id}`} className={({isActive})=>`nav-link project-nav ${isActive?"active":""}`}><span className="project-mini">{p.name.slice(0,1).toUpperCase()}</span><span className="truncate">{p.name}</span></NavLink>)}</div>
    <div className="sidebar-bottom"><div className="profile-mini"><span className="avatar">T</span><div><b>TaskFlow user</b><small>Workspace member</small></div></div><button className="logout-btn" onClick={logout}>↗ Log out</button></div></aside>
    <main className="main-content"><Routes><Route path="/" element={<Dashboard projects={projects}/>}/><Route path="/projects/:id" element={<ProjectPage projects={projects} reload={reload} notify={notify}/>}/><Route path="*" element={<Dashboard projects={projects}/>}/></Routes></main>
    {modal&&<ProjectModal save={createProject} close={()=>setModal(false)}/>}<Toast message={toast?.message} type={toast?.type} onClose={()=>setToast(null)}/></div>;
}
createRoot(document.getElementById("root")).render(<BrowserRouter><App/></BrowserRouter>);
