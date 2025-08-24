# Project Management System - Architecture & Permissions

## 🏗️ Entity Relationship Diagram

\`\`\`
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│    USER     │       │ PERMISSION  │       │    ROLE     │
├─────────────┤       ├─────────────┤       ├─────────────┤
│ _id (PK)    │       │ _id (PK)    │       │ _id (PK)    │
│ name        │       │ name        │       │ name        │
│ email       │       │ description │       │ description │
│ password    │       │ resource    │       │ level       │
│ avatar      │       │ action      │       │ permissions │
│ isActive    │       │             │       │ isSystem    │
│ lastLogin   │       │             │       │ workspace   │
└─────────────┘       └─────────────┘       └─────────────┘
       │                       │                     │
       │                       └─────────────────────┘
       │                            (Many-to-Many)
       │
       │              ┌─────────────┐
       └──────────────│ WORKSPACE   │
                      ├─────────────┤
                      │ _id (PK)    │
                      │ name        │
                      │ description │
                      │ owner (FK)  │──────┐
                      │ members[]   │      │
                      │ settings    │      │
                      │ isActive    │      │
                      └─────────────┘      │
                             │             │
                             │ (1:N)       │ (Owner)
                             │             │
                      ┌─────────────┐      │
                      │   PROJECT   │      │
                      ├─────────────┤      │
                      │ _id (PK)    │      │
                      │ name        │      │
                      │ description │      │
                      │ workspace   │──────┘
                      │ owner (FK)  │
                      │ members[]   │
                      │ status      │
                      │ priority    │
                      │ startDate   │
                      │ endDate     │
                      │ tags[]      │
                      │ isActive    │
                      └─────────────┘
                             │
                             │ (1:N)
                             │
                      ┌─────────────┐
                      │    TASK     │
                      ├─────────────┤
                      │ _id (PK)    │
                      │ title       │
                      │ description │
                      │ project     │
                      │ assignedTo  │
                      │ createdBy   │
                      │ status      │
                      │ priority    │
                      │ dueDate     │
                      │ tags[]      │
                      │ comments[]  │
                      │ attachments │
                      │ estimatedH  │
                      │ actualHours │
                      └─────────────┘
\`\`\`

## 🔐 Role-Based Access Control (RBAC) System

### System Roles & Permissions

#### **Workspace Level Roles**

| Role | Description | Permissions |
|------|-------------|-------------|
| **Owner** | Full workspace control | ALL permissions (workspace:manage, project:manage, task:manage, member:manage, role:manage) |
| **Admin** | Manage projects & members | workspace:read/update, project:manage, task:manage, member:manage, role:read |
| **Member** | Create & manage tasks | workspace:read, project:read, task:create/read/update, member:read |
| **Viewer** | Read-only access | workspace:read, project:read, task:read, member:read |

#### **Project Level Roles**

| Role | Description | Permissions |
|------|-------------|-------------|
| **Project Admin** | Full project control | project:manage, task:manage, member:read |
| **Project Member** | Manage project tasks | project:read, task:create/read/update, member:read |
| **Project Viewer** | Read-only project access | project:read, task:read, member:read |

### Permission Structure

#### **Resources & Actions**
- **Resources**: workspace, project, task, member, role
- **Actions**: create, read, update, delete, manage
- **Special Action**: `manage` grants ALL permissions for that resource

#### **Permission Examples**
\`\`\`
workspace:manage  → Full workspace control
project:create    → Can create new projects
task:update       → Can modify tasks
member:delete     → Can remove members
role:read         → Can view roles
\`\`\`

## 🔒 Authorization Flow

### 1. **Permission Hierarchy**
\`\`\`
Workspace Owner → Full Access (bypasses all checks)
    ↓
Project Owner → Full Project Access
    ↓
Role-Based Permissions → Check user's assigned role
    ↓
Special Cases → Task creator/assignee privileges
\`\`\`

### 2. **Who Can Do What**

#### **Workspace Operations**
- **Create Workspace**: Any authenticated user
- **Update/Delete Workspace**: Owner only
- **Invite Members**: Owner, Admin
- **Manage Roles**: Owner, Admin (Admin can't manage Owner role)

#### **Project Operations**
- **Create Project**: Workspace Owner, Admin, Member (with project:create)
- **Update Project**: Project Owner, Workspace Owner, users with project:update
- **Delete Project**: Project Owner, Workspace Owner, users with project:delete
- **Add Project Members**: Project Owner, Workspace Owner, users with member:create

#### **Task Operations**
- **Create Task**: Project members with task:create permission
- **Update Task**: 
  - Task assignee (can update status, add comments)
  - Task creator (can update all fields)
  - Users with task:update permission
- **Delete Task**: 
  - Task creator
  - Users with task:delete permission
- **Assign Task**: Users with task:update permission

#### **Member Management**
- **Invite Members**: Users with member:create permission
- **Change Roles**: Users with member:update permission
- **Remove Members**: Users with member:delete permission
- **View Members**: Users with member:read permission

### 3. **Special Permission Rules**

#### **Task-Level Permissions**
- **Task Creator**: Can always update/delete their own tasks
- **Task Assignee**: Can update task status and add comments
- **Project Inheritance**: If no project-level role, falls back to workspace role

#### **Ownership Privileges**
- **Workspace Owner**: Automatic full access to all workspace content
- **Project Owner**: Automatic full access to project and its tasks
- **Cannot Transfer**: Ownership transfer requires special endpoints

### 4. **Custom Roles**
- **Workspace-Scoped**: Custom roles created per workspace
- **Flexible Permissions**: Mix and match any available permissions
- **System Role Protection**: System roles cannot be modified/deleted
- **Active Assignment Check**: Roles in use cannot be deleted

## 🛡️ Security Features

### **Authentication**
- JWT-based authentication
- Password hashing with bcrypt (salt rounds: 12)
- Token expiration and refresh

### **Authorization Middleware**
- `checkWorkspacePermission()`: Validates workspace-level access
- `checkProjectPermission()`: Validates project-level access with workspace fallback
- `checkTaskPermission()`: Validates task-level access with inheritance

### **Data Protection**
- User passwords excluded from JSON responses
- Soft delete with `isActive` flags
- Input validation and sanitization
- MongoDB injection protection

## 📊 Database Relationships

### **Key Relationships**
1. **User ↔ Workspace**: 1:N (owner), M:N (member)
2. **Workspace ↔ Project**: 1:N
3. **Project ↔ Task**: 1:N
4. **User ↔ Task**: 1:N (assignee), 1:N (creator)
5. **Role ↔ Permission**: M:N
6. **User ↔ Role**: M:N (through membership)

### **Embedded Documents**
- **Workspace.members**: `{user, role, joinedAt, invitedBy}`
- **Project.members**: `{user, role, joinedAt}`
- **Task.comments**: `{author, content, createdAt}`
- **Task.attachments**: `{filename, originalName, mimeType, size, uploadedBy, uploadedAt}`

### **Indexes for Performance**
- User email (unique)
- Workspace owner, members.user
- Project workspace+name, owner, members.user
- Task project, assignedTo, status, dueDate
- Role workspace+name (unique)
- Permission resource+action

This architecture provides a scalable, secure, and flexible project management system with fine-grained access control and clear separation of concerns.
