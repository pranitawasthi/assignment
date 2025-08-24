const mongoose = require("mongoose")

const permissionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Permission name is required"],
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Permission description is required"],
      trim: true,
    },
    resource: {
      type: String,
      required: [true, "Resource is required"],
      enum: ["workspace", "project", "task", "member", "role"],
    },
    action: {
      type: String,
      required: [true, "Action is required"],
      enum: ["create", "read", "update", "delete", "manage"],
    },
  },
  {
    timestamps: true,
  },
)

// Compound index for resource and action
permissionSchema.index({ resource: 1, action: 1 })

module.exports = mongoose.model("Permission", permissionSchema)
