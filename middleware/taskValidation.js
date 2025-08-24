const { body, param, query, validationResult } = require("express-validator")

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array(),
    })
  }
  next()
}

const validateCreateTask = [
  body("title").trim().isLength({ min: 2, max: 200 }).withMessage("Task title must be between 2 and 200 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage("Description cannot exceed 2000 characters"),
  body("projectId").isMongoId().withMessage("Invalid project ID"),
  body("assignedTo").optional().isMongoId().withMessage("Invalid assignee ID"),
  body("status").optional().isIn(["todo", "in-progress", "done"]).withMessage("Invalid status"),
  body("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority"),
  body("dueDate").optional().isISO8601().withMessage("Invalid due date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("tags.*").optional().trim().isLength({ max: 50 }).withMessage("Each tag cannot exceed 50 characters"),
  body("estimatedHours").optional().isFloat({ min: 0 }).withMessage("Estimated hours must be a positive number"),
  handleValidationErrors,
]

const validateUpdateTask = [
  param("id").isMongoId().withMessage("Invalid task ID"),
  body("title")
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage("Task title must be between 2 and 200 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage("Description cannot exceed 2000 characters"),
  body("assignedTo").optional().isMongoId().withMessage("Invalid assignee ID"),
  body("status").optional().isIn(["todo", "in-progress", "done"]).withMessage("Invalid status"),
  body("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority"),
  body("dueDate").optional().isISO8601().withMessage("Invalid due date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("tags.*").optional().trim().isLength({ max: 50 }).withMessage("Each tag cannot exceed 50 characters"),
  body("estimatedHours").optional().isFloat({ min: 0 }).withMessage("Estimated hours must be a positive number"),
  body("actualHours").optional().isFloat({ min: 0 }).withMessage("Actual hours must be a positive number"),
  handleValidationErrors,
]

const validateTaskId = [param("id").isMongoId().withMessage("Invalid task ID"), handleValidationErrors]

const validateAddComment = [
  param("id").isMongoId().withMessage("Invalid task ID"),
  body("content").trim().isLength({ min: 1, max: 1000 }).withMessage("Comment must be between 1 and 1000 characters"),
  handleValidationErrors,
]

const validateUpdateComment = [
  param("id").isMongoId().withMessage("Invalid task ID"),
  param("commentId").isMongoId().withMessage("Invalid comment ID"),
  body("content").trim().isLength({ min: 1, max: 1000 }).withMessage("Comment must be between 1 and 1000 characters"),
  handleValidationErrors,
]

const validateTaskPagination = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
  query("search").optional().trim().isLength({ max: 100 }).withMessage("Search term cannot exceed 100 characters"),
  query("status").optional().isIn(["todo", "in-progress", "done"]).withMessage("Invalid status filter"),
  query("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority filter"),
  query("projectId").optional().isMongoId().withMessage("Invalid project ID"),
  query("assignedTo").optional().isMongoId().withMessage("Invalid assignee ID"),
  query("dueDateFrom").optional().isISO8601().withMessage("Invalid due date from format"),
  query("dueDateTo").optional().isISO8601().withMessage("Invalid due date to format"),
  query("sortBy")
    .optional()
    .isIn(["createdAt", "updatedAt", "dueDate", "priority", "title"])
    .withMessage("Invalid sort field"),
  query("sortOrder").optional().isIn(["asc", "desc"]).withMessage("Invalid sort order"),
  handleValidationErrors,
]

module.exports = {
  validateCreateTask,
  validateUpdateTask,
  validateTaskId,
  validateAddComment,
  validateUpdateComment,
  validateTaskPagination,
}
