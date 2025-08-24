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

const validateCreateWorkspace = [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Workspace name must be between 2 and 100 characters"),
  body("description").optional().trim().isLength({ max: 500 }).withMessage("Description cannot exceed 500 characters"),
  body("settings.isPublic").optional().isBoolean().withMessage("isPublic must be a boolean"),
  body("settings.allowMemberInvites").optional().isBoolean().withMessage("allowMemberInvites must be a boolean"),
  handleValidationErrors,
]

const validateUpdateWorkspace = [
  param("id").isMongoId().withMessage("Invalid workspace ID"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Workspace name must be between 2 and 100 characters"),
  body("description").optional().trim().isLength({ max: 500 }).withMessage("Description cannot exceed 500 characters"),
  body("settings.isPublic").optional().isBoolean().withMessage("isPublic must be a boolean"),
  body("settings.allowMemberInvites").optional().isBoolean().withMessage("allowMemberInvites must be a boolean"),
  handleValidationErrors,
]

const validateWorkspaceId = [param("id").isMongoId().withMessage("Invalid workspace ID"), handleValidationErrors]

const validateInviteMember = [
  param("id").isMongoId().withMessage("Invalid workspace ID"),
  body("email").isEmail().normalizeEmail().withMessage("Please provide a valid email"),
  body("roleId").isMongoId().withMessage("Invalid role ID"),
  handleValidationErrors,
]

const validateUpdateMemberRole = [
  param("id").isMongoId().withMessage("Invalid workspace ID"),
  param("memberId").isMongoId().withMessage("Invalid member ID"),
  body("roleId").isMongoId().withMessage("Invalid role ID"),
  handleValidationErrors,
]

const validatePagination = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100"),
  query("search").optional().trim().isLength({ max: 100 }).withMessage("Search term cannot exceed 100 characters"),
  handleValidationErrors,
]

module.exports = {
  validateCreateWorkspace,
  validateUpdateWorkspace,
  validateWorkspaceId,
  validateInviteMember,
  validateUpdateMemberRole,
  validatePagination,
}
