# Vörr-Lite: Cross-Service Dependency & Blast-Radius Explorer

**Live Demo:** https://vorr-lite.vercel.app

**Backend API:** https://onrender.com

**GitHub Repository:** https://github.com

---

## 1. Project Overview & Problem Statement
Modern microservice and cloud-native environments suffer from **fragmented context across repositories, cloud infrastructure, and incident alerting layers**. When engineers or AI agents modify shared services, two critical bottlenecks emerge:
* **Hidden Downstream & Upstream Dependencies:** Changing an API contract, database schema, or shared cache without knowing every upstream consumer causes silent cascading outages.
* **Slow Incident Triage (High MTTA/MTTR):** During live outages, on-call engineers lose valuable minutes manually tracing dependency chains to identify root causes and figure out which teams to page.

**Vörr-Lite** solves this by uniting service metadata, Git repository links, cloud resource targets, and exposed API contracts into an **interactive dependency graph** paired with a **real-time Blast-Radius Chaos Simulator** and **Pre-Deploy Breaking Change Checker**.

---

## 2. Tech Stack & System Architecture
* **Frontend:** React 19 (Vite), Tailwind CSS v4, `@xyflow/react` (interactive node-and-edge topology canvas), `lucide-react`, Axios.
* **Backend:** Node.js, Express.js (MVC pattern with centralized error handling and `ObjectId` validation middleware).
* **Database:** MongoDB Atlas with Mongoose ODM (self-referencing `ServiceNode` schema with secondary indexes on `type`, `healthStatus`, and `ownerTeam`).
* **Graph Traversal Engine:** Breadth-First Search (BFS) reverse-adjacency traversal (`server/services/blastRadiusService.js`) with cycle protection (`visited` Set) to compute hop-distance impact severity and auto-generate on-call triage runbooks.

### Folder Structure
```text
vorr-lite/
+-- client/                     # React + Vite + Tailwind + React Flow UI
¦   +-- src/
¦   ¦   +-- App.jsx             # Interactive topology graph, inspector & simulators
¦   ¦   +-- index.css           # Tailwind CSS configuration
¦   +-- vite.config.js
+-- server/                     # Node.js + Express REST API
¦   +-- config/db.js            # MongoDB Atlas connection handler
¦   +-- controllers/            # CRUD, demo topology seeder & blast-radius controller
¦   +-- middleware/             # ObjectId validator & centralized error handler
¦   +-- models/ServiceNode.js   # Self-referencing Mongoose service graph schema
¦   +-- routes/                 # RESTful API route definitions
¦   +-- services/               # BFS reverse-dependency blast-radius engine
¦   +-- server.js
+-- README.md
```

---

## 3. Local Setup & Run Instructions

### Prerequisites
* Node.js (v18+)
* MongoDB Atlas URI (or local MongoDB instance)

### Installation & Execution
1. **Clone the repository:**
   ```bash
   git clone https://github.com
   cd vorr-lite
   ```
2. **Configure & start the Backend (`server`):**
   ```bash
   cd server
   npm install
   ```
   Create a `.env` file inside `server/`:
   ```env
   PORT=5000
   MONGO_URI=your_mongodb_connection_string
   ```
   Start the server:
   ```bash
   node server.js
   ```
3. **Configure & start the Frontend (`client`):**
   ```bash
   cd ../client
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173` and click **"Seed 7-Node Cloud Demo"** to populate a realistic multi-tier cloud topology.

---

## 4. Visual Walkthrough & Key Workflows
* **Interactive Topology Canvas:** Visualizes Frontend (`web-dashboard-ui`), API Gateway (`api-gateway`), Microservices (`auth-service`, `payments-service`, `notification-worker`), and Infrastructure (`postgres-primary`, `redis-session-cache`).
* **Outage Blast-Radius Simulation:** Selecting `postgres-primary` and triggering **Simulate Outage** marks the root cause in red, highlights all 4 cascading upstream services (`auth-service`, `payments-service`, `api-gateway`, `web-dashboard-ui`) across Hop +1 to Hop +3, and outputs the 5 on-call teams to page.
* **Pre-Deploy Breaking Change Checker:** Querying any endpoint (e.g., `/api/v1/auth` or `5432`) immediately flags every downstream consumer service that would break if the contract changes.

---

## 5. Testing, Validation & Known Limitations
* **Input & Schema Validation:** Verified duplicate service names (`11000` MongoDB duplicate key error), invalid `ServiceNode` type enums, and malformed `ObjectId` parameters (`GET /api/services/invalid-id/blast-radius`) return clean `400 Bad Request` JSON responses via `errorMiddleware.js`.
* **Graph Cycle Safety:** Verified that circular dependencies (`Service A -> Service B -> Service A`) terminate cleanly without infinite loops using a `visited` Set in `blastRadiusService.js`.
* **Referential Integrity on Delete:** Deleting a service node automatically removes its `ObjectId` reference from all other services' `dependencies` arrays via `$pull`.
* **Known Limitations:**
  * Service nodes and endpoints are currently registered manually or via the demo seeder rather than ingested automatically from live Kubernetes/OpenTelemetry manifests.
  * Multi-user authentication and role-based access control (RBAC) are out of scope for this prototype.

---

## 6. Code0 (`frigga.code0`) AI Usage & Verification Log

| # | Development Activity | How Code0 Was Used | Independent Verification & Adjustments Made |
| :--- | :--- | :--- | :--- |
| **1** | **Self-Referencing Mongoose Schema (`ServiceNode.js`)** | Prompted CodeZero (`frigga.code0`) to generate a Mongoose schema supporting service types, health states, exposed endpoints, canvas coordinates, and self-referencing `ObjectId` dependencies. | Reviewed the generated schema; retained CodeZero's recommended single-field indexes (`type`, `healthStatus`, `ownerTeam`) for query performance, simplified `exposedEndpoints` from subdocuments to a flat string array, and aligned `healthStatus` enums (`Healthy`, `Degraded`, `Down`) with the frontend contract. |
| **2** | **Full-Stack React Flow Dashboard (`client/src/App.jsx`)** | Used CodeZero to scaffold the dark-mode React dashboard integrating `@xyflow/react`, the Pre-Deploy Breaking Change endpoint filter, Service Inspector, and Blast-Radius Triage panel. | Tested the live UI in Chrome (`localhost:5173`) and inspected DevTools Console; caught an invalid `lucide-react` import (`CacheRefresh`) generated by the model and instructed CodeZero to replace it with `RefreshCw`. |
| **3** | **Production Deployment & CORS/Endpoint Verification** | Verified full-stack production connectivity across Vercel (`vorr-lite.vercel.app`), Render (`https://onrender.com`), and MongoDB Atlas. | Diagnosed a CORS/URL mismatch in Chrome DevTools Network/Console when deploying the frontend, configured the production Render API endpoint (`https://onrender.com`), and verified the live 7-node topology seed and BFS blast-radius traversal end-to-end. |
