# CodeSync — Real-Time Collaborative Coding Platform

CodeSync is a distributed, real-time collaborative coding platform that enables multiple developers to write, edit, manage and execute code within a shared workspace. Built using a scalable microservices architecture, CodeSync combines conflict-free collaborative editing, WebSocket communication, Redis-backed synchronization, containerized code execution and intelligent load balancing.

The platform provides a lightweight browser-based development environment where users can collaborate instantly without account registration or permanent server-side project storage.

## Features

### Real-Time Collaboration

- Simultaneous multi-user code editing using Yjs CRDTs.
- Real-time synchronization through WebSockets.
- Multi-user cursor tracking and participant awareness.
- Live typing indicators.
- Shareable workspace invitation links.
- Automatic reconnection and document synchronization.
- Cross-instance collaboration using Redis and Socket.IO.

### Integrated Development Environment

- Monaco Editor integration.
- Syntax highlighting for multiple programming languages.
- Hierarchical file and folder management.
- Multiple editor tabs.
- File creation, renaming and deletion.
- Automatic programming language detection.
- Integrated execution terminal.
- Custom dialogs and responsive dark-themed interface.

### Code Execution

- Docker-based isolated execution environments.
- Support for multi-file projects.
- Standard input and output handling.
- Compilation and runtime error reporting.
- Execution timeout enforcement.
- CPU, memory and process restrictions.
- Network-disabled execution containers.
- Automatic execution container cleanup.

| Language | Runtime |
|---|---|
| C | GCC |
| C++ | G++ |
| Java | OpenJDK 21 |
| Python | Python 3.12 |
| JavaScript | Node.js 22 |

### Workspace Management

- ZIP-based project import and export.
- Automatic filtering of unsupported binary files and unnecessary dependencies.
- Optional browser-based recovery using IndexedDB.
- Temporary workspace storage using Redis.
- Workspace expiration and automatic cleanup.
- No mandatory authentication or account registration.

### Scalability and Reliability

- Distributed microservices architecture.
- Multiple Collaboration Service instances.
- Redis-backed document synchronization.
- Optimistic Redis transactions for concurrent document updates.
- Socket.IO Redis Adapter for distributed broadcasting.
- Round-robin WebSocket load balancing.
- Health-aware request routing.
- Automatic client reconnection during service failures.
- Centralized API Gateway.
- Docker Compose orchestration.
- Nginx reverse proxy.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Code Editor | Monaco Editor |
| Backend | Node.js, Express.js |
| Real-Time Communication | Socket.IO, WebSockets |
| Collaborative Editing | Yjs, Y-Monaco, CRDTs |
| Distributed Communication | Redis, Redis Pub/Sub, Socket.IO Redis Adapter |
| Temporary Storage | Redis |
| Local Recovery | IndexedDB |
| API Gateway | Express.js, HTTP Proxy Middleware |
| Load Balancing | Round-Robin, Health-Based Routing |
| Code Execution | Docker Engine |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Nginx |
| Security | Helmet, CORS, Rate Limiting, Input Validation |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[Browser Client] --> B[Nginx Reverse Proxy]
    B --> C[API Gateway]

    C --> D[Collaboration Instance 1]
    C --> E[Collaboration Instance 2]
    C --> F[Execution Service]

    D <--> G[Redis]
    E <--> G

    F --> H[Docker Engine]

    H --> I[C and C++ Container]
    H --> J[Java Container]
    H --> K[Python Container]
    H --> L[JavaScript Container]

    A <--> M[IndexedDB Local Recovery]
```

CodeSync separates collaborative editing, code execution and request routing into independently managed services. Redis provides shared temporary document storage and distributed event broadcasting, enabling users connected to different backend instances to collaborate within the same workspace.

The API Gateway monitors backend health and distributes incoming WebSocket connections across available Collaboration Service instances. Nginx serves the frontend and forwards API and WebSocket traffic to the Gateway.

## Microservices

### Collaboration Service

Responsible for managing shared workspaces and real-time collaborative editing.

- Yjs document synchronization.
- Workspace lifecycle management.
- Participant and cursor awareness.
- Distributed event broadcasting.
- Redis-backed document storage.
- Concurrent document merging.
- Workspace cleanup and expiration.
- Connection and participant restrictions.

### Execution Service

Responsible for compiling and executing user-submitted source code inside restricted Docker containers.

- Language-specific execution environments.
- Multi-file compilation and execution.
- Standard input processing.
- Standard output and error capture.
- Execution resource restrictions.
- Timeout enforcement.
- Temporary filesystem management.
- Container lifecycle management.

### API Gateway

Acts as the centralized entry point for backend communication.

- HTTP request forwarding.
- WebSocket proxying.
- Round-robin load balancing.
- Health-based service selection.
- Request identification and logging.
- API rate limiting.
- Upstream error handling.
- Graceful shutdown.

### Redis

Provides shared infrastructure for distributed collaboration.

- Temporary Yjs document snapshots.
- Optimistic transaction-based document merging.
- Cross-instance event broadcasting.
- Workspace expiration through TTL.
- Distributed participant information exchange through the Socket.IO adapter.

### Nginx

Acts as the frontend web server and reverse proxy.

- Static React application hosting.
- WebSocket upgrade forwarding.
- API request forwarding.
- Static asset caching.
- Single-page application routing.
- Unified application entry point.

## Project Structure

```text
CodeSync/
│
├── Frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── providers/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── public/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.js
│
├── Backend/
│   ├── config/
│   ├── middleware/
│   ├── services/
│   ├── sockets/
│   ├── utils/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── server.js
│
├── ExecutionService/
│   ├── config/
│   ├── controllers/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── package.json
│   └── server.js
│
├── Gateway/
│   ├── middleware/
│   ├── routes/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── server.js
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

Ensure the following software is installed:

- Node.js 22 or later
- npm
- Docker Desktop
- Docker Compose
- Git

### Clone the Repository

```bash
git clone https://github.com/Aditya-Raj-Kaushik/CodeSync.git
cd CodeSync
```

### Download Execution Images

```bash
docker pull gcc:14
docker pull eclipse-temurin:21-jdk
docker pull python:3.12-slim
docker pull node:22-slim
```

These images provide the language-specific environments required by the Execution Service.

## Environment Variables

### Frontend

Create `Frontend/.env` for standalone development.

```env
VITE_SERVER_URL=http://localhost:4000
VITE_EXECUTION_URL=http://localhost:4000
```

### Collaboration Service

Create `Backend/.env`.

```env
PORT=3000
HOST=127.0.0.1
CLIENT_URL=http://localhost:5173

ROOM_TTL=1800000
ROOM_CLEANUP_INTERVAL=60000

MAX_ROOMS=100
MAX_PARTICIPANTS_PER_ROOM=20
MAX_CONNECTIONS=200

MAX_DOCUMENT_SIZE=10485760
MAX_UPDATE_SIZE=1048576
MAX_AWARENESS_SIZE=16384

MAX_EVENTS_PER_SECOND=100
MAX_JOIN_EVENTS_PER_MINUTE=10

REDIS_URL=redis://127.0.0.1:6379
REDIS_KEY_PREFIX=codesync
REDIS_DOCUMENT_TTL=1800
```

### Execution Service

Create `ExecutionService/.env`.

```env
PORT=3001
CLIENT_URL=http://localhost:5173
EXECUTION_TIMEOUT=15000
MAX_OUTPUT_SIZE=65536
MAX_CONCURRENT_EXECUTIONS=2
```

### API Gateway

Create `Gateway/.env`.

```env
PORT=4000
HOST=127.0.0.1
CLIENT_URL=http://localhost:5173

COLLABORATION_URLS=http://127.0.0.1:3000,http://127.0.0.1:3002
EXECUTION_URL=http://127.0.0.1:3001

PROXY_TIMEOUT=60000
HEALTH_CHECK_INTERVAL=5000
```

Docker Compose supplies container-specific environment variables automatically.

## Running with Docker Compose

### Start the Execution Service

The Execution Service runs on the host machine to access Docker Engine and manage temporary source directories.

```powershell
cd ExecutionService
npm ci
$env:HOST="0.0.0.0"
$env:PORT="3001"
npm start
```

Keep the Execution Service protected from external network access using appropriate firewall rules.

### Start the Infrastructure

Open another terminal in the project root.

```bash
docker compose up -d --build
```

Docker Compose starts:

- Frontend with Nginx
- API Gateway
- Collaboration Service Instance 1
- Collaboration Service Instance 2
- Redis

### Access the Application

```text
http://localhost:5173
```

### Verify Container Status

```bash
docker compose ps
```

### Verify Gateway Health

```powershell
Invoke-RestMethod http://localhost:4000/health
```

### Verify Redis

```bash
docker compose exec redis redis-cli ping
```

### View Service Logs

```bash
docker compose logs -f
```

### Stop the Infrastructure

```bash
docker compose down
```

## Service Ports

| Service | Port | Accessibility |
|---|---:|---|
| Frontend / Nginx | 5173 | Localhost |
| API Gateway | 4000 | Localhost |
| Collaboration Instance 1 | 3000 | Internal Docker network |
| Collaboration Instance 2 | 3000 | Internal Docker network |
| Execution Service | 3001 | Host machine |
| Redis | 6379 | Internal Docker network |

Both Collaboration Service containers use port 3000 internally. Docker networking isolates their respective network namespaces.

## API Reference

### API Gateway

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Aggregated microservice health |
| POST | `/api/execution/run` | Execute a source code project |
| WebSocket | `/socket.io/` | Real-time collaboration |

### Collaboration Service

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service and Redis health |
| GET | `/stats` | Workspace and connection statistics |

### Execution Service

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Execution Service health |
| POST | `/api/execution/run` | Compile and execute source code |

### Execution Request Example

```json
{
    "language": "python",
    "entryFile": "main.py",
    "stdin": "10\n",
    "files": [
        {
            "path": "main.py",
            "content": "print(int(input()) * 2)"
        }
    ]
}
```

### Execution Result Example

```json
{
    "stdout": "20\n",
    "stderr": "",
    "exitCode": 0,
    "timedOut": false,
    "outputLimitExceeded": false,
    "executionTime": 350
}
```

Execution time is illustrative. The result may be wrapped in an API response envelope.

## WebSocket Events

| Event | Purpose |
|---|---|
| `join-room` | Join a collaborative workspace |
| `leave-room` | Leave the current workspace |
| `sync-document` | Synchronize initial document state |
| `document-update` | Exchange collaborative document updates |
| `awareness-update` | Synchronize participant awareness |
| `collaboration-error` | Report collaboration errors |

## Distributed Collaboration Workflow

1. A user creates or joins a workspace.
2. The browser establishes a WebSocket connection through Nginx.
3. The API Gateway selects a healthy Collaboration Service instance.
4. The Collaboration Service retrieves the workspace state from Redis.
5. Yjs synchronizes the workspace with the connected client.
6. User edits are transmitted as incremental CRDT updates.
7. Redis transactions merge concurrent updates into the shared document.
8. The Socket.IO Redis Adapter broadcasts updates across backend instances.
9. Connected clients apply the updates to their local documents.
10. If a backend instance becomes unavailable, disconnected clients can reconnect through another healthy instance.

## Code Execution Workflow

1. The user selects a supported source file.
2. The frontend collects the workspace source files and standard input.
3. The execution request is forwarded through Nginx and the API Gateway.
4. The Execution Service validates the request.
5. Source files are written to a temporary directory.
6. A restricted language-specific Docker container is created.
7. The submitted program is compiled and executed.
8. Standard output, standard error and execution metadata are collected.
9. Execution containers and temporary files are removed.
10. Results are displayed in the integrated terminal.

## Horizontal Scaling

CodeSync supports multiple Collaboration Service instances without requiring users to connect to the same backend server.

The API Gateway implements round-robin load balancing for incoming WebSocket connections. Redis acts as the shared document store, while the Socket.IO Redis Adapter distributes collaboration events between instances.

The Gateway periodically monitors service health and excludes unavailable instances from new connection routing.

WebSocket-only transport removes the sticky-session requirement associated with Socket.IO HTTP polling.

## Fault Tolerance

CodeSync incorporates several mechanisms to improve service availability:

- Periodic microservice health checks.
- Health-aware load balancing.
- Automatic WebSocket reconnection.
- Redis-backed temporary document recovery.
- Concurrent document merging.
- Graceful service shutdown.
- Docker container restart policies.
- Optional IndexedDB recovery.

Redis remains a shared dependency and a single point of failure in the current deployment configuration.

## Security

### Application Security

- Helmet-based HTTP security headers.
- Restricted CORS configuration.
- HTTP and WebSocket rate limiting.
- Workspace identifier validation.
- Document update validation.
- Participant and connection limits.
- Request payload restrictions.
- File path validation.
- ZIP import restrictions.

### Execution Security

- Separate Docker containers for code execution.
- Disabled container networking.
- Read-only container root filesystem.
- Non-root execution user.
- Linux capability restrictions.
- No-new-privileges configuration.
- CPU and memory restrictions.
- Process count restrictions.
- Execution timeout enforcement.
- Output size restrictions.
- Automatic container cleanup.

These controls provide isolation for local development and controlled environments. Additional sandbox hardening is required before exposing arbitrary code execution to untrusted public users.

## Data Storage and Privacy

CodeSync follows a temporary workspace model rather than maintaining permanent server-side user projects.

- Redis stores temporary workspace documents.
- Workspace documents expire automatically.
- Redis disk persistence is disabled in the default configuration.
- IndexedDB recovery is optional and browser-specific.
- Users can download projects as ZIP archives.
- No mandatory user accounts are required.
- Workspace links act as access capabilities and should be shared only with intended collaborators.

## Monitoring and Observability

The platform provides basic operational visibility through:

- Aggregated Gateway health checks.
- Individual microservice health endpoints.
- Redis connection status.
- Workspace statistics.
- Participant and connection counts.
- Memory consumption statistics.
- Request identifiers.
- HTTP request logging.
- Docker container logs.
- Container resource monitoring.

```bash
docker stats --no-stream
```

## Design Principles

- Microservices architecture
- Separation of concerns
- Distributed systems
- Conflict-free replicated data types
- Event-driven communication
- Horizontal scalability
- Temporary state management
- Container-based execution
- Resource isolation
- Health-aware load balancing
- Modular service development
- Privacy-conscious workspace management

## Deployment Roadmap

- Jenkins-based CI/CD pipeline.
- Automated testing and container image builds.
- AWS ECS deployment for application services.
- Production-grade execution worker infrastructure.
- HTTPS and TLS configuration.
- Distributed rate limiting.
- Redis high availability.
- Centralized monitoring with Prometheus and Grafana.
- Improved large-document synchronization.
- Enhanced execution sandboxing.
- Automated infrastructure provisioning.

## Use Cases

- Remote pair programming.
- Collaborative software development.
- Technical interview practice.
- Coding workshops and classrooms.
- Programming assignments.
- Team-based debugging.
- Collaborative competitive programming.
- Rapid code prototyping.

## Author

**Aditya Raj Kaushik**

Computer Science and Engineering

GitHub: [Aditya-Raj-Kaushik](https://github.com/Aditya-Raj-Kaushik)

## Acknowledgements

CodeSync is built using open-source technologies, including React, Node.js, Monaco Editor, Yjs, Socket.IO, Redis, Docker and Nginx.

---

**CodeSync — Collaborate. Code. Execute. Scale.**