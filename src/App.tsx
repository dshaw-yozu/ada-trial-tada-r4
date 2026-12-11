import { useState, type FormEvent } from "react";
import { appendTask, createTask, formatDueDate, loadTasks, type Task } from "./tasks";

export function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [tags, setTags] = useState("");

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const task = createTask(title, dueDate, tags);
    if (!task) return;
    setTasks(appendTask(tasks, task));
    setTitle("");
    setDueDate("");
    setTags("");
  }

  return (
    <main>
      <h1>Ta-Da tasks</h1>

      <form aria-label="Add a task" onSubmit={addTask}>
        <label>
          Title
          <input name="title" required value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Due date
          <input name="dueDate" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </label>
        <label>
          Tags
          <input
            name="tags"
            placeholder="Separate tags with commas"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
          />
        </label>
        <button type="submit">Add task</button>
      </form>

      <h2>Tasks</h2>
      {tasks.length === 0 ? (
        <p>No tasks yet.</p>
      ) : (
        <ul aria-label="Tasks">
          {tasks.map((task, index) => (
            // A task item holds no state of its own, so its place is a safe key.
            <li key={index}>
              <span>{task.title}</span>
              {task.dueDate && (
                <>
                  {" "}
                  Due <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
                </>
              )}
              {task.tags.length > 0 && (
                <ul aria-label={`Tags for ${task.title}`}>
                  {task.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
