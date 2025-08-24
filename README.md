# Project Management System Backend

A comprehensive backend system for project management with workspaces, projects, tasks, and role-based access control.

## 🚀 Features

- **User Authentication**: JWT-based authentication with secure password hashing
- **Workspace Management**: Create and manage workspaces with team members
- **Project Management**: Organize projects within workspaces with member assignments
- **Task Management**: Create, assign, and track tasks with comments and attachments
- **Role-Based Access Control**: Flexible permission system with workspace and project-level roles
- **RESTful APIs**: Complete set of REST endpoints for all operations
- **Data Validation**: Comprehensive input validation and error handling
- **Pagination & Filtering**: Advanced search, filtering, and pagination capabilities

## 🛠 Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Validation**: Express Validator
- **Security**: Helmet, CORS, Rate Limiting
- **Password Hashing**: bcryptjs

## 📋 Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn package manager

## ⚡ Quick Start

### 1. Installation

\`\`\`bash
# Clone the repository
git clone <repository-url>
cd project-management-backend

# Install dependencies
npm install
\`\`\`

### 2. Environment Setup

Create a `.env` file in the root directory:

\`\`\`env
# Database
MONGODB_URI=mongodb://localhost:27017/project-management

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d

# Server
PORT=5000
NODE_ENV=development
\`\`\`

### 3. Database Setup

\`\`\`bash
# Initialize system roles and permissions
npm run seed

# Or run individually
node scripts/initializeSystemData.js
node scripts/seedData.js
\`\`\`

### 4. Start the Server

\`\`\`bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
\`\`\`

The server will start on `http://localhost:5000`

## 📚 API Documentation

### Base URL
\`\`\`
http://localhost:5000/api
\`\`\`

### Authentication

All protected endpoints require a Bearer token in the Authorization header:
\`\`\`
Authorization: Bearer <your-jwt-token>
\`\`\`

### 🔐 Authentication Endpoints

#### Register User
\`\`\`http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
\`\`\`

#### Login User
\`\`\`http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
\`\`\`

#### Get Current User
\`\`\`http
GET /api/auth/me
Authorization: Bearer <token>
\`\`\`

#### Update Profile
\`\`\`http
PUT /api/auth/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "John Smith",
  "email": "johnsmith@example.com"
}
\`\`\`

### 🏢 Workspace Endpoints

#### Get All Workspaces
\`\`\`http
GET /api/workspaces?page=1&limit=10&search=tech
Authorization: Bearer <token>
\`\`\`

#### Get Workspace by ID
\`\`\`http
GET /api/workspaces/:id
Authorization: Bearer <token>
\`\`\`

#### Create Workspace
\`\`\`http
POST /api/workspaces
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "My Workspace",
  "description": "A workspace for my team",
  "settings": {
    "isPublic": false,
    "allowMemberInvites": true
  }
}
\`\`\`

#### Update Workspace
\`\`\`http
PUT /api/workspaces/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Workspace Name",
  "description": "Updated description"
}
\`\`\`

#### Delete Workspace
\`\`\`http
DELETE /api/workspaces/:id
Authorization: Bearer <token>
\`\`\`

### 👥 Member Management Endpoints

#### Get Workspace Members
\`\`\`http
GET /api/members/workspace/:id
Authorization: Bearer <token>
\`\`\`

#### Invite Member to Workspace
\`\`\`http
POST /api/members/workspace/:id/invite
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "newmember@example.com",
  "roleId": "role-id-here"
}
\`\`\`

#### Update Member Role
\`\`\`http
PUT /api/members/workspace/:id/member/:memberId/role
Authorization: Bearer <token>
Content-Type: application/json

{
  "roleId": "new-role-id-here"
}
\`\`\`

#### Remove Member
\`\`\`http
DELETE /api/members/workspace/:id/member/:memberId
Authorization: Bearer <token>
\`\`\`

### 📁 Project Endpoints

#### Get All Projects
\`\`\`http
GET /api/projects?workspaceId=workspace-id&status=active&page=1&limit=10
Authorization: Bearer <token>
\`\`\`

#### Get Project by ID
\`\`\`http
GET /api/projects/:id
Authorization: Bearer <token>
\`\`\`

#### Create Project
\`\`\`http
POST /api/projects
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Mobile App Project",
  "description": "Developing a mobile application",
  "workspaceId": "workspace-id-here",
  "status": "active",
  "priority": "high",
  "startDate": "2024-01-15T00:00:00.000Z",
  "endDate": "2024-06-30T00:00:00.000Z",
  "tags": ["mobile", "react-native"]
}
\`\`\`

#### Update Project
\`\`\`http
PUT /api/projects/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Project Name",
  "status": "completed",
  "priority": "medium"
}
\`\`\`

#### Add Project Member
\`\`\`http
POST /api/projects/:id/members
Authorization: Bearer <token>
Content-Type: application/json

{
  "userId": "user-id-here",
  "roleId": "role-id-here"
}
\`\`\`

### ✅ Task Endpoints

#### Get All Tasks
\`\`\`http
GET /api/tasks?projectId=project-id&status=todo&assignedTo=user-id&page=1&limit=10
Authorization: Bearer <token>
\`\`\`

#### Get Task by ID
\`\`\`http
GET /api/tasks/:id
Authorization: Bearer <token>
\`\`\`

#### Create Task
\`\`\`http
POST /api/tasks
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Implement user authentication",
  "description": "Build secure user authentication system",
  "projectId": "project-id-here",
  "assignedTo": "user-id-here",
  "status": "todo",
  "priority": "high",
  "dueDate": "2024-02-15T00:00:00.000Z",
  "tags": ["auth", "security"],
  "estimatedHours": 20
}
\`\`\`

#### Update Task
\`\`\`http
PUT /api/tasks/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Updated task title",
  "status": "in-progress",
  "actualHours": 15
}
\`\`\`

#### Add Task Comment
\`\`\`http
POST /api/tasks/:id/comments
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": "This is a comment on the task"
}
\`\`\`

#### Get My Tasks
\`\`\`http
GET /api/tasks/my-tasks?status=in-progress&page=1&limit=10
Authorization: Bearer <token>
\`\`\`

### 🔐 Role & Permission Endpoints

#### Get All Permissions
\`\`\`http
GET /api/roles/permissions
Authorization: Bearer <token>
\`\`\`

#### Get System Roles
\`\`\`http
GET /api/roles/system
Authorization: Bearer <token>
\`\`\`

#### Get Workspace Roles
\`\`\`http
GET /api/roles/workspace/:workspaceId
Authorization: Bearer <token>
\`\`\`

#### Create Custom Role
\`\`\`http
POST /api/roles/workspace/:workspaceId
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Custom Role",
  "description": "A custom role with specific permissions",
  "level": "project",
  "permissions": ["permission-id-1", "permission-id-2"]
}
\`\`\`

## 🔒 Role-Based Access Control

### System Roles

#### Workspace Level
- **Owner**: Full access to workspace and all projects
- **Admin**: Manage projects, tasks, and members
- **Member**: Create and manage own tasks
- **Viewer**: Read-only access

#### Project Level
- **Project Admin**: Full access to specific project
- **Project Member**: Create and manage tasks in project
- **Project Viewer**: Read-only access to project

### Permissions

The system uses resource-action based permissions:

- **Workspace**: `workspace:read`, `workspace:update`, `workspace:delete`, `workspace:manage`
- **Project**: `project:create`, `project:read`, `project:update`, `project:delete`, `project:manage`
- **Task**: `task:create`, `task:read`, `task:update`, `task:delete`, `task:manage`
- **Member**: `member:create`, `member:read`, `member:update`, `member:delete`, `member:manage`
- **Role**: `role:create`, `role:read`, `role:update`, `role:delete`, `role:manage`

## 📊 Sample Data

The system comes with sample data for testing:

### Sample Users
- **john@example.com** / password123 (Workspace Owner)
- **jane@example.com** / password123 (Admin/Owner)
- **mike@example.com** / password123 (Member/Owner)
- **sarah@example.com** / password123 (Member)
- **david@example.com** / password123 (Admin)
- **lisa@example.com** / password123 (Member)

### Sample Workspaces
- **Tech Startup Inc**: Technology startup workspace
- **Design Agency Pro**: Creative design agency
- **Marketing Solutions**: Marketing company workspace

## 🧪 Testing

### Using Postman

1. Import the API endpoints into Postman
2. Set up environment variables:
   - `baseUrl`: `http://localhost:5000/api`
   - `token`: Your JWT token after login

### Manual Testing Flow

1. **Register/Login**: Get authentication token
2. **Create Workspace**: Create a new workspace
3. **Invite Members**: Add team members to workspace
4. **Create Project**: Add projects to workspace
5. **Create Tasks**: Add tasks to projects
6. **Test Permissions**: Try different operations with different user roles

## 🚀 Deployment

### Environment Variables for Production

\`\`\`env
NODE_ENV=production
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/project-management
JWT_SECRET=your-production-jwt-secret-key
PORT=5000
\`\`\`

### Docker Deployment

\`\`\`dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
\`\`\`

## 🔧 API Response Format

### Success Response
\`\`\`json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    // Response data here
  }
}
\`\`\`

### Error Response
\`\`\`json
{
  "success": false,
  "message": "Error description",
  "errors": [
    // Validation errors if any
  ]
}
\`\`\`

### Paginated Response
\`\`\`json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": [
    // Array of items
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 50,
    "itemsPerPage": 10,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
\`\`\`

## 🛡 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt rounds
- **Input Validation**: Comprehensive validation using express-validator
- **Rate Limiting**: Protection against brute force attacks
- **CORS**: Cross-origin resource sharing configuration
- **Helmet**: Security headers middleware
- **Role-Based Access**: Fine-grained permission system

## 📈 Performance Features

- **Database Indexing**: Optimized MongoDB indexes for fast queries
- **Pagination**: Efficient data pagination for large datasets
- **Query Optimization**: Optimized database queries with population
- **Caching**: Response caching for frequently accessed data

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation for common solutions

---

**Happy Coding! 🚀**
