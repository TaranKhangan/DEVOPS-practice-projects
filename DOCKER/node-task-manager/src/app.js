const express = require('express');

const app = express();

app.use(express.json());

const PORT = 3000;

const tasks = [
    { id: 1, task: "Learn Docker", completed: false },
    { id: 2, task: "Practice Node.js", completed: true }
];

// Home route
app.get('/', (req, res) => {
    res.send("Welcome to Node.js Task Manager!");
});

// Get all tasks
app.get('/tasks', (req, res) => {
    res.json(tasks);
});

// Add a new task
app.post('/tasks', (req, res) => {
    const newTask = {
        id: tasks.length + 1,
        task: req.body.task,
        completed: false
    };

    tasks.push(newTask);

    res.json(newTask);
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
