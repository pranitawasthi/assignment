const express = require("express")
const mongoose = require("mongoose")
const Task = require("../models/Task")
const Project = require("../models/Project")
const Workspace = require("../models/Workspace")
const User = require("../models/User")
const { authenticate } = require("../middleware/auth")
const { successResponse, errorResponse, paginatedResponse } = require("../utils/response")
const {
  validateCreateTask,
  validateUpdateTask,
  validateTaskId,
  validateAddComment,
  validateUpdateComment,
  validateTaskPagination,
} = require("../middleware/taskValidation")

const router = express.Router()

// Apply authentication to all routes
router.use(authenticate)

// Helper function to check if user has access to project
const checkProjectAccess = async (projectId, userId) => {
  const project = await Project.findOne({
    _id: projectId,
    isActive: true,
  }).populate("workspace")

  if (!project) return null

  const workspace = await Workspace.findOne({
    _id: project.workspace._id,
    $or: [{ owner: userId }, { "members.user": userId }],
    isActive: true,
  })

  return workspace ? project : null
}

// Helper function to check if user has access to task
const checkTaskAccess = async (taskId, userId) => {
  const task = await Task.findById(taskId).populate("project")
  if (!task) return null

  const project = await checkProjectAccess(task.project._id, userId)
  return project ? task : null
}

// @route   GET /api/tasks
// @desc    Get all tasks for the authenticated user
// @access  Private
router.get("/", validateTaskPagination, async (req, res) => {
  try {
    const page = Number.parseInt(req.query.page) || 1
    const limit = Number.parseInt(req.query.limit) || 10
    const search = req.query.search || ""
    const status = req.query.status
    const priority = req.query.priority
    const projectId = req.query.projectId
    const assignedTo = req.query.assignedTo
    const dueDateFrom = req.query.dueDateFrom
    const dueDateTo = req.query.dueDateTo
    const sortBy = req.query.sortBy || "updatedAt"
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1
    const skip = (page - 1) * limit

    // Get user's accessible workspaces
    const userWorkspaces = await Workspace.find({
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    }).distinct("_id")

    // Get user's accessible projects
    const userProjects = await Project.find({
      workspace: { $in: userWorkspaces },
      isActive: true,
    }).distinct("_id")

    // Build search query
    const searchQuery = {
      project: { $in: userProjects },
    }

    if (projectId) {
      // Verify user has access to the specific project
      const hasAccess = await checkProjectAccess(projectId, req.user._id)
      if (!hasAccess) {
        return errorResponse(res, "Access denied to project", 403)
      }
      searchQuery.project = projectId
    }

    if (search) {
      searchQuery.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { tags: { $in: [new RegExp(search, "i")] } },
      ]
    }

    if (status) {
      searchQuery.status = status
    }

    if (priority) {
      searchQuery.priority = priority
    }

    if (assignedTo) {
      searchQuery.assignedTo = assignedTo
    }

    if (dueDateFrom || dueDateTo) {
      searchQuery.dueDate = {}
      if (dueDateFrom) {
        searchQuery.dueDate.$gte = new Date(dueDateFrom)
      }
      if (dueDateTo) {
        searchQuery.dueDate.$lte = new Date(dueDateTo)
      }
    }

    const sortOptions = {}
    sortOptions[sortBy] = sortOrder

    const tasks = await Task.find(searchQuery)
      .populate("project", "name workspace")
      .populate({
        path: "project",
        populate: {
          path: "workspace",
          select: "name",
        },
      })
      .populate("assignedTo", "name email avatar")
      .populate("createdBy", "name email avatar")
      .populate("comments.author", "name email avatar")
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)

    const total = await Task.countDocuments(searchQuery)

    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
      itemsPerPage: limit,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    }

    return paginatedResponse(res, "Tasks retrieved successfully", tasks, pagination)
  } catch (error) {
    console.error("Get tasks error:", error)
    return errorResponse(res, "Server error while fetching tasks")
  }
})

// @route   GET /api/tasks/:id
// @desc    Get a specific task
// @access  Private
router.get("/:id", validateTaskId, async (req, res) => {
  try {
    const task = await checkTaskAccess(req.params.id, req.user._id)

    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    await task.populate("project", "name workspace")
    await task.populate({
      path: "project",
      populate: {
        path: "workspace",
        select: "name",
      },
    })
    await task.populate("assignedTo", "name email avatar")
    await task.populate("createdBy", "name email avatar")
    await task.populate("comments.author", "name email avatar")
    await task.populate("attachments.uploadedBy", "name email")

    return successResponse(res, "Task retrieved successfully", { task })
  } catch (error) {
    console.error("Get task error:", error)
    return errorResponse(res, "Server error while fetching task")
  }
})

// @route   POST /api/tasks
// @desc    Create a new task
// @access  Private
router.post("/", validateCreateTask, async (req, res) => {
  try {
    const { title, description, projectId, assignedTo, status, priority, dueDate, tags, estimatedHours } = req.body

    // Check project access
    const project = await checkProjectAccess(projectId, req.user._id)
    if (!project) {
      return errorResponse(res, "Project not found or access denied", 404)
    }

    // If assignedTo is provided, verify the user is a project member
    if (assignedTo) {
      const isProjectMember = project.members.some((member) => member.user.toString() === assignedTo)
      if (!isProjectMember) {
        return errorResponse(res, "Assigned user must be a project member", 400)
      }
    }

    // Create task
    const task = new Task({
      title,
      description,
      project: projectId,
      assignedTo: assignedTo || null,
      createdBy: req.user._id,
      status: status || "todo",
      priority: priority || "medium",
      dueDate: dueDate ? new Date(dueDate) : null,
      tags: tags || [],
      estimatedHours: estimatedHours || null,
    })

    await task.save()

    // Populate the created task
    await task.populate("project", "name workspace")
    await task.populate("assignedTo", "name email avatar")
    await task.populate("createdBy", "name email avatar")

    return successResponse(res, "Task created successfully", { task }, 201)
  } catch (error) {
    console.error("Create task error:", error)
    return errorResponse(res, "Server error while creating task")
  }
})

// @route   PUT /api/tasks/:id
// @desc    Update a task
// @access  Private
router.put("/:id", validateUpdateTask, async (req, res) => {
  try {
    const { title, description, assignedTo, status, priority, dueDate, tags, estimatedHours, actualHours } = req.body

    const task = await checkTaskAccess(req.params.id, req.user._id)
    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    // Check if user can update this task
    const project = await Project.findById(task.project).populate("workspace")
    const isTaskCreator = task.createdBy.toString() === req.user._id.toString()
    const isAssignee = task.assignedTo && task.assignedTo.toString() === req.user._id.toString()
    const isProjectOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = project.workspace.owner.toString() === req.user._id.toString()

    if (!isTaskCreator && !isAssignee && !isProjectOwner && !isWorkspaceOwner) {
      return errorResponse(
        res,
        "Permission denied. Only task creator, assignee, or project/workspace owner can update task",
        403,
      )
    }

    // If assignedTo is being changed, verify the new assignee is a project member
    if (assignedTo && assignedTo !== task.assignedTo?.toString()) {
      const isProjectMember = project.members.some((member) => member.user.toString() === assignedTo)
      if (!isProjectMember) {
        return errorResponse(res, "Assigned user must be a project member", 400)
      }
    }

    // Fine-grained permission: only assignee can mark task as done (bonus feature)
    if (status === "done" && task.status !== "done") {
      if (!isAssignee && !isProjectOwner && !isWorkspaceOwner) {
        return errorResponse(
          res,
          "Only the task assignee, project owner, or workspace owner can mark task as done",
          403,
        )
      }
    }

    // Update task
    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(assignedTo !== undefined && { assignedTo: assignedTo || null }),
        ...(status && { status }),
        ...(priority && { priority }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(tags && { tags }),
        ...(estimatedHours !== undefined && { estimatedHours }),
        ...(actualHours !== undefined && { actualHours }),
      },
      { new: true, runValidators: true },
    )
      .populate("project", "name workspace")
      .populate("assignedTo", "name email avatar")
      .populate("createdBy", "name email avatar")

    return successResponse(res, "Task updated successfully", { task: updatedTask })
  } catch (error) {
    console.error("Update task error:", error)
    return errorResponse(res, "Server error while updating task")
  }
})

// @route   DELETE /api/tasks/:id
// @desc    Delete a task
// @access  Private
router.delete("/:id", validateTaskId, async (req, res) => {
  try {
    const task = await checkTaskAccess(req.params.id, req.user._id)
    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    // Check if user can delete this task
    const project = await Project.findById(task.project).populate("workspace")
    const isTaskCreator = task.createdBy.toString() === req.user._id.toString()
    const isProjectOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = project.workspace.owner.toString() === req.user._id.toString()

    if (!isTaskCreator && !isProjectOwner && !isWorkspaceOwner) {
      return errorResponse(
        res,
        "Permission denied. Only task creator, project owner, or workspace owner can delete task",
        403,
      )
    }

    await Task.findByIdAndDelete(req.params.id)

    return successResponse(res, "Task deleted successfully")
  } catch (error) {
    console.error("Delete task error:", error)
    return errorResponse(res, "Server error while deleting task")
  }
})

// @route   POST /api/tasks/:id/comments
// @desc    Add comment to task
// @access  Private
router.post("/:id/comments", validateAddComment, async (req, res) => {
  try {
    const { content } = req.body

    const task = await checkTaskAccess(req.params.id, req.user._id)
    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    // Add comment
    task.comments.push({
      author: req.user._id,
      content,
      createdAt: new Date(),
    })

    await task.save()

    // Populate the new comment
    await task.populate("comments.author", "name email avatar")

    const newComment = task.comments[task.comments.length - 1]

    return successResponse(res, "Comment added successfully", { comment: newComment }, 201)
  } catch (error) {
    console.error("Add comment error:", error)
    return errorResponse(res, "Server error while adding comment")
  }
})

// @route   PUT /api/tasks/:id/comments/:commentId
// @desc    Update task comment
// @access  Private
router.put("/:id/comments/:commentId", validateUpdateComment, async (req, res) => {
  try {
    const { content } = req.body

    const task = await checkTaskAccess(req.params.id, req.user._id)
    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    // Find comment
    const comment = task.comments.id(req.params.commentId)
    if (!comment) {
      return errorResponse(res, "Comment not found", 404)
    }

    // Check if user is comment author
    if (comment.author.toString() !== req.user._id.toString()) {
      return errorResponse(res, "Permission denied. Only comment author can update comment", 403)
    }

    // Update comment
    comment.content = content
    await task.save()

    // Populate updated comment
    await task.populate("comments.author", "name email avatar")

    const updatedComment = task.comments.id(req.params.commentId)

    return successResponse(res, "Comment updated successfully", { comment: updatedComment })
  } catch (error) {
    console.error("Update comment error:", error)
    return errorResponse(res, "Server error while updating comment")
  }
})

// @route   DELETE /api/tasks/:id/comments/:commentId
// @desc    Delete task comment
// @access  Private
router.delete("/:id/comments/:commentId", validateTaskId, async (req, res) => {
  try {
    const task = await checkTaskAccess(req.params.id, req.user._id)
    if (!task) {
      return errorResponse(res, "Task not found or access denied", 404)
    }

    // Find comment
    const comment = task.comments.id(req.params.commentId)
    if (!comment) {
      return errorResponse(res, "Comment not found", 404)
    }

    // Check if user is comment author or has admin privileges
    const project = await Project.findById(task.project).populate("workspace")
    const isCommentAuthor = comment.author.toString() === req.user._id.toString()
    const isProjectOwner = project.owner.toString() === req.user._id.toString()
    const isWorkspaceOwner = project.workspace.owner.toString() === req.user._id.toString()

    if (!isCommentAuthor && !isProjectOwner && !isWorkspaceOwner) {
      return errorResponse(res, "Permission denied", 403)
    }

    // Remove comment
    task.comments.pull(req.params.commentId)
    await task.save()

    return successResponse(res, "Comment deleted successfully")
  } catch (error) {
    console.error("Delete comment error:", error)
    return errorResponse(res, "Server error while deleting comment")
  }
})

// @route   GET /api/tasks/my-tasks
// @desc    Get tasks assigned to the authenticated user
// @access  Private
router.get("/my-tasks", validateTaskPagination, async (req, res) => {
  try {
    const page = Number.parseInt(req.query.page) || 1
    const limit = Number.parseInt(req.query.limit) || 10
    const status = req.query.status
    const priority = req.query.priority
    const skip = (page - 1) * limit

    // Build search query for user's assigned tasks
    const searchQuery = {
      assignedTo: req.user._id,
    }

    if (status) {
      searchQuery.status = status
    }

    if (priority) {
      searchQuery.priority = priority
    }

    const tasks = await Task.find(searchQuery)
      .populate("project", "name workspace")
      .populate({
        path: "project",
        populate: {
          path: "workspace",
          select: "name",
        },
      })
      .populate("createdBy", "name email avatar")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)

    const total = await Task.countDocuments(searchQuery)

    const pagination = {
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
      itemsPerPage: limit,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    }

    return paginatedResponse(res, "My tasks retrieved successfully", tasks, pagination)
  } catch (error) {
    console.error("Get my tasks error:", error)
    return errorResponse(res, "Server error while fetching my tasks")
  }
})

module.exports = router
