const express = require('express');
const mongoose = require('mongoose');
const Todo = require('../models/Todo');

const router = express.Router();

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateObjectId(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid todo ID format' });
    return false;
  }
  return true;
}

// GET /api/todos - List all todos (optional ?completed=true|false)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.completed !== undefined) {
      if (req.query.completed === 'true') {
        filter.completed = true;
      } else if (req.query.completed === 'false') {
        filter.completed = false;
      } else {
        return res
          .status(400)
          .json({ error: 'Query parameter "completed" must be "true" or "false"' });
      }
    }

    const todos = await Todo.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(todos);
  } catch (err) {
    return next(err);
  }
});

// GET /api/todos/:id - Get a single todo by ID
router.get('/:id', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;

    const todo = await Todo.findById(req.params.id);
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    return res.status(200).json(todo);
  } catch (err) {
    return next(err);
  }
});

// POST /api/todos - Create a new todo
router.post('/', async (req, res, next) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }

    const { title, completed } = req.body;

    if (title !== undefined && typeof title !== 'string') {
      return res.status(400).json({ error: 'Title must be a string' });
    }
    if (completed !== undefined && typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'Completed must be a boolean' });
    }

    const todoData = { title };
    if (completed !== undefined) {
      todoData.completed = completed;
    }

    const todo = await Todo.create(todoData);
    return res.status(201).json(todo);
  } catch (err) {
    return next(err);
  }
});

// Shared handler for PUT and PATCH /api/todos/:id
async function updateTodo(req, res, next) {
  try {
    if (!validateObjectId(req.params.id, res)) return;

    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }

    const updates = {};
    if (req.body.title !== undefined) {
      if (typeof req.body.title !== 'string') {
        return res.status(400).json({ error: 'Title must be a string' });
      }
      updates.title = req.body.title;
    }
    if (req.body.completed !== undefined) {
      if (typeof req.body.completed !== 'boolean') {
        return res.status(400).json({ error: 'Completed must be a boolean' });
      }
      updates.completed = req.body.completed;
    }

    if (Object.keys(updates).length === 0) {
      return res
        .status(400)
        .json({ error: 'Provide at least one field to update (title or completed)' });
    }

    const todo = await Todo.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    return res.status(200).json(todo);
  } catch (err) {
    return next(err);
  }
}

router.put('/:id', updateTodo);
router.patch('/:id', updateTodo);

// DELETE /api/todos/:id - Delete a todo by ID
router.delete('/:id', async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id, res)) return;

    const deletedTodo = await Todo.findByIdAndDelete(req.params.id);
    if (!deletedTodo) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    return res.status(200).json({
      message: 'Todo deleted successfully',
      todo: deletedTodo,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
