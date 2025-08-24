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

const validateCreateProject = [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Project name must be between 2 and 100 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Description cannot exceed 1000 characters"),
  body("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
  body("status")
    .optional()
    .isIn(["planning", "active", "on-hold", "completed", "cancelled"])
    .withMessage("Invalid status"),
  body("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority"),
  body("startDate").optional().isISO8601().withMessage("Invalid start date format"),
  body("endDate").optional().isISO8601().withMessage("Invalid end date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("tags.*").optional().trim().isLength({ max: 50 }).withMessage("Each tag cannot exceed 50 characters"),
  handleValidationErrors,
]

const validateUpdateProject = [
  param("id").isMongoId().withMessage("Invalid project ID"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Project name must be between 2 and 100 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Description cannot exceed 1000 characters"),
  body("status")
    .optional()
    .isIn(["planning", "active", "on-hold", "completed", "cancelled"])
    .withMessage("Invalid status"),
  body("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority"),
  body("startDate").optional().isISO8601().withMessage("Invalid start date format"),
  body("endDate").optional().isISO8601().withMessage("Invalid end date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("tags.*").optional().trim().isLength({ max: 50 }).withMessage("Each tag cannot exceed 50 characters"),
  handleValidationErrors,
]

const validateProjectId = [param("id").isMongoId().withMessage("Invalid project ID"), handleValidationErrors]

const validateAddProjectMember = [
  param("id").isMongoId().withMessage("Invalid project ID"),
  body("userId").isMongoId().withMessage("Invalid user ID"),
  body("roleId").isMongoId().withMessage("Invalid role ID"),
  handleValidationErrors,
]

const validateUpdateProjectMemberRole = [
  param("id").isMongoId().withMessage("Invalid project ID"),
  param("memberId").isMongoId().withMessage("Invalid member ID"),
  body("roleId").isMongoId().withMessage("Invalid role ID"),
  handleValidationErrors,
]

const validateProjectPagination = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
  query("search").optional().trim().isLength({ max: 100 }).withMessage("Search term cannot exceed 100 characters"),
  query("status")
    .optional()
    .isIn(["planning", "active", "on-hold", "completed", "cancelled"])
    .withMessage("Invalid status filter"),
  query("priority").optional().isIn(["low", "medium", "high", "urgent"]).withMessage("Invalid priority filter"),
  query("workspaceId").optional().isMongoId().withMessage("Invalid workspace ID"),
  handleValidationErrors,
]

module.exports = {
  validateCreateProject,
  validateUpdateProject,
  validateProjectId,
  validateAddProjectMember,
  validateUpdateProjectMemberRole,
  validateProjectPagination,
}
