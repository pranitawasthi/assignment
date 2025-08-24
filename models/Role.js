const mongoose = require("mongoose")

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Role name is required"],
      trim: true,
      maxlength: [30, "Role name cannot exceed 30 characters"],
    },
    description: {
      type: String,
      required: [true, "Role description is required"],
      trim: true,
    },
    level: {
      type: String,
      required: [true, "Role level is required"],
      enum: ["workspace", "project"],
      default: "project",
    },
    permissions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Permission",
      },
    ],
    isSystem: {
      type: Boolean,
      default: false, // System roles cannot be deleted
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: function () {
        return !this.isSystem
      },
    },
  },
  {
    timestamps: true,
  },
)

// Compound index for workspace and name
roleSchema.index({ workspace: 1, name: 1 }, { unique: true })

module.exports = mongoose.model("Role", roleSchema)
