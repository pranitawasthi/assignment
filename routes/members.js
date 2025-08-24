const express = require("express")
const mongoose = require("mongoose")
const Workspace = require("../models/Workspace")
const User = require("../models/User")
const Role = require("../models/Role")
const { authenticate } = require("../middleware/auth")
const { successResponse, errorResponse } = require("../utils/response")
const {
  validateWorkspaceId,
  validateInviteMember,
  validateUpdateMemberRole,
} = require("../middleware/workspaceValidation")

const router = express.Router()

// Apply authentication to all routes
router.use(authenticate)

// @route   GET /api/members/workspace/:id
// @desc    Get all members of a workspace
// @access  Private
router.get("/workspace/:id", validateWorkspaceId, async (req, res) => {
  try {
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }],
      isActive: true,
    })
      .populate("members.user", "name email avatar isActive lastLogin")
      .populate("members.role", "name description permissions")
      .populate("members.invitedBy", "name email")

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    const members = workspace.members.map((member) => ({
      id: member._id,
      user: member.user,
      role: member.role,
      joinedAt: member.joinedAt,
      invitedBy: member.invitedBy,
    }))

    return successResponse(res, "Workspace members retrieved successfully", { members })
  } catch (error) {
    console.error("Get workspace members error:", error)
    return errorResponse(res, "Server error while fetching workspace members")
  }
})

// @route   POST /api/members/workspace/:id/invite
// @desc    Invite a user to workspace
// @access  Private
router.post("/workspace/:id/invite", validateInviteMember, async (req, res) => {
  try {
    const { email, roleId } = req.body

    // Find workspace and check if user has permission to invite
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        {
          "members.user": req.user._id,
          "settings.allowMemberInvites": true,
        },
      ],
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or permission denied", 404)
    }

    // Find user to invite
    const userToInvite = await User.findOne({ email, isActive: true })
    if (!userToInvite) {
      return errorResponse(res, "User not found or inactive", 404)
    }

    // Check if user is already a member
    const existingMember = workspace.members.find((member) => member.user.toString() === userToInvite._id.toString())

    if (existingMember) {
      return errorResponse(res, "User is already a member of this workspace", 400)
    }

    // Verify role exists and belongs to workspace or is system role
    const role = await Role.findOne({
      _id: roleId,
      $or: [{ workspace: req.params.id }, { isSystem: true }],
    })

    if (!role) {
      return errorResponse(res, "Invalid role", 400)
    }

    // Add member to workspace
    workspace.members.push({
      user: userToInvite._id,
      role: roleId,
      joinedAt: new Date(),
      invitedBy: req.user._id,
    })

    await workspace.save()

    // Populate the new member data
    await workspace.populate("members.user", "name email avatar")
    await workspace.populate("members.role", "name description")
    await workspace.populate("members.invitedBy", "name email")

    const newMember = workspace.members[workspace.members.length - 1]

    return successResponse(res, "User invited to workspace successfully", { member: newMember }, 201)
  } catch (error) {
    console.error("Invite member error:", error)
    return errorResponse(res, "Server error while inviting member")
  }
})

// @route   PUT /api/members/workspace/:id/member/:memberId/role
// @desc    Update member role in workspace
// @access  Private
router.put("/workspace/:id/member/:memberId/role", validateUpdateMemberRole, async (req, res) => {
  try {
    const { roleId } = req.body

    // Find workspace and check ownership
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Find member
    const memberIndex = workspace.members.findIndex((member) => member._id.toString() === req.params.memberId)

    if (memberIndex === -1) {
      return errorResponse(res, "Member not found", 404)
    }

    // Prevent owner from changing their own role
    if (workspace.members[memberIndex].user.toString() === req.user._id.toString()) {
      return errorResponse(res, "Cannot change your own role", 400)
    }

    // Verify role exists
    const role = await Role.findOne({
      _id: roleId,
      $or: [{ workspace: req.params.id }, { isSystem: true }],
    })

    if (!role) {
      return errorResponse(res, "Invalid role", 400)
    }

    // Update member role
    workspace.members[memberIndex].role = roleId
    await workspace.save()

    // Populate updated data
    await workspace.populate("members.user", "name email avatar")
    await workspace.populate("members.role", "name description")

    const updatedMember = workspace.members[memberIndex]

    return successResponse(res, "Member role updated successfully", { member: updatedMember })
  } catch (error) {
    console.error("Update member role error:", error)
    return errorResponse(res, "Server error while updating member role")
  }
})

// @route   DELETE /api/members/workspace/:id/member/:memberId
// @desc    Remove member from workspace
// @access  Private
router.delete("/workspace/:id/member/:memberId", validateWorkspaceId, async (req, res) => {
  try {
    // Find workspace and check ownership
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Find member
    const memberIndex = workspace.members.findIndex((member) => member._id.toString() === req.params.memberId)

    if (memberIndex === -1) {
      return errorResponse(res, "Member not found", 404)
    }

    // Prevent owner from removing themselves
    if (workspace.members[memberIndex].user.toString() === req.user._id.toString()) {
      return errorResponse(res, "Cannot remove yourself from workspace", 400)
    }

    // Remove member
    workspace.members.splice(memberIndex, 1)
    await workspace.save()

    return successResponse(res, "Member removed from workspace successfully")
  } catch (error) {
    console.error("Remove member error:", error)
    return errorResponse(res, "Server error while removing member")
  }
})

// @route   POST /api/members/workspace/:id/leave
// @desc    Leave workspace (for non-owners)
// @access  Private
router.post("/workspace/:id/leave", validateWorkspaceId, async (req, res) => {
  try {
    // Find workspace
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      "members.user": req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or you are not a member", 404)
    }

    // Prevent owner from leaving
    if (workspace.owner.toString() === req.user._id.toString()) {
      return errorResponse(res, "Workspace owner cannot leave. Transfer ownership first.", 400)
    }

    // Remove user from members
    workspace.members = workspace.members.filter((member) => member.user.toString() !== req.user._id.toString())

    await workspace.save()

    return successResponse(res, "Left workspace successfully")
  } catch (error) {
    console.error("Leave workspace error:", error)
    return errorResponse(res, "Server error while leaving workspace")
  }
})

// @route   PUT /api/members/workspace/:id/transfer-ownership
// @desc    Transfer workspace ownership
// @access  Private
router.put("/workspace/:id/transfer-ownership", validateWorkspaceId, async (req, res) => {
  try {
    const { newOwnerId } = req.body

    if (!newOwnerId || !mongoose.Types.ObjectId.isValid(newOwnerId)) {
      return errorResponse(res, "Valid new owner ID is required", 400)
    }

    // Find workspace and check ownership
    const workspace = await Workspace.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isActive: true,
    })

    if (!workspace) {
      return errorResponse(res, "Workspace not found or access denied", 404)
    }

    // Check if new owner is a member
    const newOwnerMember = workspace.members.find((member) => member.user.toString() === newOwnerId)

    if (!newOwnerMember) {
      return errorResponse(res, "New owner must be a member of the workspace", 400)
    }

    // Get owner role
    const ownerRole = await Role.findOne({ name: "Owner", isSystem: true })
    const memberRole = await Role.findOne({ name: "Member", isSystem: true })

    if (!ownerRole || !memberRole) {
      return errorResponse(res, "System roles not found", 500)
    }

    // Update ownership
    workspace.owner = newOwnerId

    // Update roles: new owner gets owner role, old owner gets member role
    workspace.members.forEach((member) => {
      if (member.user.toString() === newOwnerId) {
        member.role = ownerRole._id
      } else if (member.user.toString() === req.user._id.toString()) {
        member.role = memberRole._id
      }
    })

    await workspace.save()

    return successResponse(res, "Workspace ownership transferred successfully")
  } catch (error) {
    console.error("Transfer ownership error:", error)
    return errorResponse(res, "Server error while transferring ownership")
  }
})

module.exports = router
