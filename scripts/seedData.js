const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const User = require("../models/User")
const Workspace = require("../models/Workspace")
const Project = require("../models/Project")
const Task = require("../models/Task")
const Role = require("../models/Role")
const Permission = require("../models/Permission")
const initializeSystemData = require("./initializeSystemData")
require("dotenv").config()

const seedData = async () => {
  try {
    console.log("Connecting to MongoDB...")
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/project-management")

    // Clear existing data
    console.log("Clearing existing data...")
    await Task.deleteMany({})
    await Project.deleteMany({})
    await Workspace.deleteMany({})
    await User.deleteMany({})
    await Role.deleteMany({ isSystem: false }) // Keep system roles
    // Don't clear permissions as they're system data

    // Initialize system data first
    console.log("Initializing system data...")
    await initializeSystemData()

    // Get system roles
    const ownerRole = await Role.findOne({ name: "Owner", isSystem: true })
    const adminRole = await Role.findOne({ name: "Admin", isSystem: true })
    const memberRole = await Role.findOne({ name: "Member", isSystem: true })
    const viewerRole = await Role.findOne({ name: "Viewer", isSystem: true })
    const projectAdminRole = await Role.findOne({ name: "Project Admin", isSystem: true })
    const projectMemberRole = await Role.findOne({ name: "Project Member", isSystem: true })
                                               
    // Create sample users  
    console.log("Creating sample users...")
    const users = []

    const sampleUsers = [
      {
        name: "John Doe",
        email: "john@example.com",
        password: "password123",
      },
      {
        name: "Jane Smith",
        email: "jane@example.com",
        password: "password123",
      },
      {
        name: "Mike Johnson",
        email: "mike@example.com",
        password: "password123",
      },
      {
        name: "Sarah Wilson",
        email: "sarah@example.com",
        password: "password123",
      },
      {
        name: "David Brown",
        email: "david@example.com",
        password: "password123",
      },
      {
        name: "Lisa Davis",
        email: "lisa@example.com",
        password: "password123",
      },
    ]

    for (const userData of sampleUsers) {
      const salt = await bcrypt.genSalt(12)
      const hashedPassword = await bcrypt.hash(userData.password, salt)

      const user = await User.create({
        name: userData.name,
        email: userData.email,
        password: hashedPassword,
        isActive: true,
      })
      users.push(user)
      console.log(`Created user: ${user.name}`)
    }

    // Create sample workspaces
    console.log("Creating sample workspaces...")
    const workspaces = []

    const workspaceData = [
      {
        name: "Tech Startup Inc",
        description: "A fast-growing technology startup focused on innovative solutions",
        owner: users[0]._id, // John Doe
        members: [
          { user: users[0]._id, role: ownerRole._id },
          { user: users[1]._id, role: adminRole._id, invitedBy: users[0]._id },
          { user: users[2]._id, role: memberRole._id, invitedBy: users[0]._id },
          { user: users[3]._id, role: memberRole._id, invitedBy: users[1]._id },
        ],
        settings: {
          isPublic: false,
          allowMemberInvites: true,
        },
      },
      {
        name: "Design Agency Pro",
        description: "Creative design agency specializing in digital experiences",
        owner: users[1]._id, // Jane Smith
        members: [
          { user: users[1]._id, role: ownerRole._id },
          { user: users[4]._id, role: adminRole._id, invitedBy: users[1]._id },
          { user: users[5]._id, role: memberRole._id, invitedBy: users[1]._id },
        ],
        settings: {
          isPublic: true,
          allowMemberInvites: false,
        },
      },
      {
        name: "Marketing Solutions",
        description: "Full-service marketing and advertising company",
        owner: users[2]._id, // Mike Johnson
        members: [
          { user: users[2]._id, role: ownerRole._id },
          { user: users[3]._id, role: memberRole._id, invitedBy: users[2]._id },
          { user: users[4]._id, role: viewerRole._id, invitedBy: users[2]._id },
        ],
        settings: {
          isPublic: false,
          allowMemberInvites: true,
        },
      },
    ]

    for (const wsData of workspaceData) {
      const workspace = await Workspace.create(wsData)
      workspaces.push(workspace)
      console.log(`Created workspace: ${workspace.name}`)
    }

    // Create sample projects
    console.log("Creating sample projects...")
    const projects = []

    const projectData = [
      // Tech Startup Inc projects
      {
        name: "Mobile App Development",
        description: "Develop a cross-platform mobile application for our core service",
        workspace: workspaces[0]._id,
        owner: users[0]._id,
        members: [
          { user: users[0]._id, role: projectAdminRole._id },    
          { user: users[1]._id, role: projectMemberRole._id },
          { user: users[2]._id, role: projectMemberRole._id },
        ],
        status: "active",
        priority: "high",
        startDate: new Date("2024-01-15"),
        endDate: new Date("2024-06-30"),
        tags: ["mobile", "react-native", "ios", "android"],
      },
      {
        name: "Website Redesign",
        description: "Complete overhaul of company website with modern design and improved UX",
        workspace: workspaces[0]._id,
        owner: users[1]._id,
        members: [
          { user: users[1]._id, role: projectAdminRole._id },
          { user: users[3]._id, role: projectMemberRole._id },
        ],
        status: "planning",
        priority: "medium",
        startDate: new Date("2024-02-01"),
        endDate: new Date("2024-04-15"),
        tags: ["web", "design", "ux", "frontend"],
      },
      // Design Agency Pro projects
      {
        name: "Brand Identity Package",
        description: "Complete brand identity design for a new client including logo, colors, and guidelines",
        workspace: workspaces[1]._id,
        owner: users[1]._id,
        members: [
          { user: users[1]._id, role: projectAdminRole._id },
          { user: users[4]._id, role: projectMemberRole._id },
          { user: users[5]._id, role: projectMemberRole._id },
        ],
        status: "active",
        priority: "urgent",
        startDate: new Date("2024-01-20"),
        endDate: new Date("2024-03-01"),
        tags: ["branding", "logo", "identity", "design"],
      },
      // Marketing Solutions projects
      {
        name: "Social Media Campaign",
        description: "Q1 social media marketing campaign for major client",
        workspace: workspaces[2]._id,
        owner: users[2]._id,
        members: [
          { user: users[2]._id, role: projectAdminRole._id },
          { user: users[3]._id, role: projectMemberRole._id },
        ],
        status: "active",
        priority: "high",
        startDate: new Date("2024-01-01"),
        endDate: new Date("2024-03-31"),
        tags: ["social-media", "marketing", "campaign", "content"],
      },
    ]

    for (const projData of projectData) {
      const project = await Project.create(projData)
      projects.push(project)
      console.log(`Created project: ${project.name}`)
    }

    // Create sample tasks
    console.log("Creating sample tasks...")

    const taskData = [
      // Mobile App Development tasks
      {
        title: "Set up development environment",
        description: "Configure React Native development environment for both iOS and Android",
        project: projects[0]._id,
        assignedTo: users[2]._id,
        createdBy: users[0]._id,
        status: "done",
        priority: "high",
        dueDate: new Date("2024-01-20"),
        tags: ["setup", "environment", "react-native"],
        estimatedHours: 8,
        actualHours: 6,
        comments: [
          {
            author: users[2]._id,
            content: "Environment setup completed successfully. Both iOS and Android simulators are working.",
            createdAt: new Date("2024-01-19"),
          },
        ],
      },
      {
        title: "Design app wireframes",
        description: "Create detailed wireframes for all main app screens",
        project: projects[0]._id,
        assignedTo: users[1]._id,
        createdBy: users[0]._id,
        status: "in-progress",
        priority: "high",
        dueDate: new Date("2024-02-05"),
        tags: ["design", "wireframes", "ux"],
        estimatedHours: 16,
        comments: [
          {
            author: users[1]._id,
            content: "Working on the main dashboard wireframes. Should have initial draft by tomorrow.",
            createdAt: new Date("2024-01-25"),
          },
        ],
      },
      {
        title: "Implement user authentication",
        description: "Build secure user authentication system with JWT tokens",
        project: projects[0]._id,
        assignedTo: users[2]._id,
        createdBy: users[0]._id,
        status: "todo",
        priority: "high",
        dueDate: new Date("2024-02-15"),
        tags: ["auth", "security", "backend"],
        estimatedHours: 20,
      },
      {
        title: "Create API documentation",
        description: "Document all API endpoints with examples and response formats",
        project: projects[0]._id,
        assignedTo: users[0]._id,
        createdBy: users[1]._id,
        status: "todo",
        priority: "medium",
        dueDate: new Date("2024-03-01"),
        tags: ["documentation", "api"],
        estimatedHours: 12,
      },
      // Website Redesign tasks
      {
        title: "Conduct user research",
        description: "Interview existing users to understand pain points and requirements",
        project: projects[1]._id,
        assignedTo: users[3]._id,
        createdBy: users[1]._id,
        status: "done",
        priority: "high",
        dueDate: new Date("2024-02-10"),
        tags: ["research", "ux", "interviews"],
        estimatedHours: 24,
        actualHours: 28,
        comments: [
          {
            author: users[3]._id,
            content: "Completed interviews with 15 users. Key findings documented in shared drive.",
            createdAt: new Date("2024-02-08"),
          },
          {
            author: users[1]._id,
            content: "Great work! The insights will be very helpful for the design phase.",
            createdAt: new Date("2024-02-09"),
          },
        ],
      },
      {
        title: "Create design mockups",
        description: "Design high-fidelity mockups for all main pages",
        project: projects[1]._id,
        assignedTo: users[1]._id,
        createdBy: users[1]._id,
        status: "in-progress",
        priority: "high",
        dueDate: new Date("2024-02-25"),
        tags: ["design", "mockups", "ui"],
        estimatedHours: 32,
      },
      // Brand Identity Package tasks
      {
        title: "Logo concept development",
        description: "Create 5-10 initial logo concepts based on client brief",
        project: projects[2]._id,
        assignedTo: users[4]._id,
        createdBy: users[1]._id,
        status: "done",
        priority: "urgent",
        dueDate: new Date("2024-01-25"),
        tags: ["logo", "concepts", "design"],
        estimatedHours: 16,
        actualHours: 18,
      },
      {
        title: "Color palette selection",
        description: "Develop comprehensive color palette with primary, secondary, and accent colors",
        project: projects[2]._id,
        assignedTo: users[5]._id,
        createdBy: users[1]._id,
        status: "in-progress",
        priority: "high",
        dueDate: new Date("2024-02-01"),
        tags: ["colors", "palette", "branding"],
        estimatedHours: 8,
      },
      // Social Media Campaign tasks
      {
        title: "Content calendar planning",
        description: "Plan content calendar for Q1 with post types, themes, and scheduling",
        project: projects[3]._id,
        assignedTo: users[3]._id,
        createdBy: users[2]._id,
        status: "done",
        priority: "high",
        dueDate: new Date("2024-01-10"),
        tags: ["content", "calendar", "planning"],
        estimatedHours: 12,
        actualHours: 10,
      },
      {
        title: "Create social media graphics",
        description: "Design graphics templates for Instagram, Facebook, and LinkedIn posts",
        project: projects[3]._id,
        assignedTo: users[3]._id,
        createdBy: users[2]._id,
        status: "in-progress",
        priority: "medium",
        dueDate: new Date("2024-02-15"),
        tags: ["graphics", "social-media", "templates"],
        estimatedHours: 20,
      },
    ]

    for (const taskDataItem of taskData) {
      const task = await Task.create(taskDataItem)
      console.log(`Created task: ${task.title}`)
    }

    console.log("\n✅ Sample data seeding completed successfully!")
    console.log("\n📊 Summary:")
    console.log(`- Users: ${users.length}`)
    console.log(`- Workspaces: ${workspaces.length}`)
    console.log(`- Projects: ${projects.length}`)
    console.log(`- Tasks: ${taskData.length}`)

    console.log("\n🔐 Sample Login Credentials:")
    console.log("Email: john@example.com | Password: password123 (Workspace Owner)")
    console.log("Email: jane@example.com | Password: password123 (Admin/Owner)")
    console.log("Email: mike@example.com | Password: password123 (Member/Owner)")
    console.log("Email: sarah@example.com | Password: password123 (Member)")
    console.log("Email: david@example.com | Password: password123 (Admin)")
    console.log("Email: lisa@example.com | Password: password123 (Member)")
  } catch (error) {
    console.error("Error seeding data:", error)
  } finally {
    await mongoose.connection.close()
  }
}

// Run if called directly
if (require.main === module) {
  seedData()
}

module.exports = seedData
