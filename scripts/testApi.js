const axios = require("axios")

const BASE_URL = "http://localhost:5000/api"
let authToken = ""

// Test configuration
const testConfig = {
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
}

// Create axios instance
const api = axios.create(testConfig)

// Add auth token to requests
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`
  }
  return config
})

// Test functions
const runApiTests = async () => {
  console.log("🚀 Starting API Tests...\n")

  try {
    // Test 1: Health Check
    console.log("1. Testing Health Check...")
    const healthResponse = await axios.get(`${BASE_URL}/../health`)
    console.log("✅ Health check passed:", healthResponse.data.status)

    // Test 2: User Registration
    console.log("\n2. Testing User Registration...")
    const registerData = {
      name: "API Test User",
      // email: `test${Date.now()}@example.com`,
      email: `john@example.com`,
      password: "Password123",
    }

    const registerResponse = await api.post("/auth/register", registerData)
    authToken = registerResponse.data.data.token
    console.log("✅ User registered successfully")

    // Test 3: User Login
    console.log("\n3. Testing User Login...")
    const loginResponse = await api.post("/auth/login", {
      email: "john@example.com",
      password: "Password123",
    })
    authToken = loginResponse.data.data.token
    console.log("✅ User login successful")

    // Test 4: Get Current User
    console.log("\n4. Testing Get Current User...")
    const userResponse = await api.get("/auth/me")
    console.log("✅ Current user retrieved:", userResponse.data.data.user.name)

    // Test 5: Get Workspaces
    console.log("\n5. Testing Get Workspaces...")
    const workspacesResponse = await api.get("/workspaces")
    console.log("✅ Workspaces retrieved:", workspacesResponse.data.data.length, "workspaces")

    if (workspacesResponse.data.data.length > 0) {
      const workspaceId = workspacesResponse.data.data[0]._id

      // Test 6: Get Workspace Details
      console.log("\n6. Testing Get Workspace Details...")
      const workspaceResponse = await api.get(`/workspaces/${workspaceId}`)
      console.log("✅ Workspace details retrieved:", workspaceResponse.data.data.workspace.name)

      // Test 7: Get Projects
      console.log("\n7. Testing Get Projects...")
      const projectsResponse = await api.get(`/projects?workspaceId=${workspaceId}`)
      console.log("✅ Projects retrieved:", projectsResponse.data.data.length, "projects")

      if (projectsResponse.data.data.length > 0) {
        const projectId = projectsResponse.data.data[0]._id

        // Test 8: Get Tasks
        console.log("\n8. Testing Get Tasks...")
        const tasksResponse = await api.get(`/tasks?projectId=${projectId}`)
        console.log("✅ Tasks retrieved:", tasksResponse.data.data.length, "tasks")

        // Test 9: Create Task
        console.log("\n9. Testing Create Task...")
        const taskData = {
          title: "API Test Task",
          description: "A task created via API testing",
          projectId: projectId,
          status: "todo",
          priority: "medium",
          tags: ["api-test"],
          estimatedHours: 4,
        }

        const createTaskResponse = await api.post("/tasks", taskData)
        const newTaskId = createTaskResponse.data.data.task._id
        console.log("✅ Task created successfully:", createTaskResponse.data.data.task.title)

        // Test 10: Add Task Comment
        console.log("\n10. Testing Add Task Comment...")
        const commentResponse = await api.post(`/tasks/${newTaskId}/comments`, {
          content: "This is a test comment added via API",
        })
        console.log("✅ Comment added successfully")

        // Test 11: Update Task
        console.log("\n11. Testing Update Task...")
        const updateTaskResponse = await api.put(`/tasks/${newTaskId}`, {
          status: "in-progress",
          actualHours: 2,
        })
        console.log("✅ Task updated successfully")

        // Test 12: Get My Tasks
        console.log("\n12. Testing Get My Tasks...")
        const myTasksResponse = await api.get("/tasks/my-tasks")
        console.log("✅ My tasks retrieved:", myTasksResponse.data.data.length, "tasks")
      }
    }

    // Test 13: Get System Roles
    console.log("\n13. Testing Get System Roles...")
    const rolesResponse = await api.get("/roles/system")
    console.log("✅ System roles retrieved:", rolesResponse.data.data.roles.length, "roles")

    // Test 14: Get Permissions
    console.log("\n14. Testing Get Permissions...")
    const permissionsResponse = await api.get("/roles/permissions")
    console.log("✅ Permissions retrieved:", permissionsResponse.data.data.permissions.length, "permissions")

    console.log("\n🎉 All API tests completed successfully!")
  } catch (error) {
    console.error("\n❌ API test failed:")
    if (error.response) {
      console.error("Status:", error.response.status)
      console.error("Message:", error.response.data.message)
      console.error("Errors:", error.response.data.errors)
    } else {
      console.error("Error:", error.message)
    }
  }
}

// Run tests if called directly
if (require.main === module) {
  runApiTests()
}

module.exports = runApiTests
