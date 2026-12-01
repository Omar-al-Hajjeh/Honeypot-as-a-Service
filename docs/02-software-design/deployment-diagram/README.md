# Deployment Diagram – Honeypot-as-a-Service (HaaS)

## 1. Overview

This document describes the Deployment Diagram of the Honeypot-as-a-Service (HaaS) MVP.

The Deployment Diagram illustrates the physical deployment architecture of the HaaS platform, showing the hardware nodes, execution environments, deployed software components, and communication between them.

It provides an overview of how the frontend, backend, honeypot services, and database are distributed across the deployment infrastructure.

## 2. Purpose

The purpose of this diagram is to:

- Illustrate the physical architecture of the HaaS platform.
- Identify the servers and deployment environments.
- Show where the frontend, backend, and honeypots are deployed.
- Represent communication between deployment nodes.
- Understand infrastructure requirements.
- Provide a foundation for implementation and deployment.

## 3. Deployment Nodes

The HaaS MVP consists of the following deployment nodes:

| Deployment Node | Description |
|---|---|
| User Device | Allows users to access the HaaS platform through a web browser. |
| Application Server | Hosts the frontend and backend services. |
| Honeypot Server | Runs the SSH and HTTP/HTTPS honeypot services. |
| Database Server | Stores platform information, configurations, and collected events. |

## 4. Deployed Components

### 4.1 User Device

- **Web Browser:** Provides access to the HaaS dashboard.

### 4.2 Application Server

- **Frontend:** Provides the user interface and dashboard.
- **Backend API:** Handles authentication, API requests, and honeypot management.

### 4.3 Honeypot Server

- **SSH Honeypot:** Simulates SSH services and collects interaction data.
- **HTTP/HTTPS Honeypot:** Simulates web services and collects HTTP/HTTPS interaction data.

### 4.4 Database Server

- **PostgreSQL:** Stores user information, honeypot configurations, and collected events.

## 5. Communication Between Nodes

The main communication relationships are:

1. Users access the platform through a web browser.
2. The browser communicates with the frontend using HTTPS.
3. The frontend sends API requests to the backend.
4. The backend communicates with the database to store and retrieve information.
5. The backend manages and monitors the honeypot services.
6. External visitors interact with the exposed SSH and HTTP/HTTPS honeypots.
7. Honeypots send collected interaction events to the backend through a secure event interface.

## 6. Deployment Technologies

The proposed technologies for the HaaS MVP include:

| Layer | Technology |
|---|---|
| Operating System | Linux |
| Frontend | React |
| Backend | Python / FastAPI |
| Containerization | Docker |
| SSH Honeypot | Cowrie |
| HTTP/HTTPS Honeypot | Python / HTTP Service |
| Database | PostgreSQL |
| Communication | HTTPS / REST API |

These technologies represent the proposed implementation stack and may be adjusted during development.

## 7. Diagram

The Deployment Diagram is available in the following image:

`deployment-diagram.png`

![HaaS Deployment Diagram](deployment-diagram.png)

## 8. Security Considerations

The deployment architecture should consider the following security requirements:

- Isolate honeypot services from the main application infrastructure.
- Restrict access to database services.
- Secure communication between application and honeypot services.
- Apply appropriate network access controls.
- Monitor honeypot activity and system logs.
- Prevent honeypots from being used to access or attack other systems.

## 9. Scope

This diagram represents the proposed deployment architecture of the HaaS MVP, focusing on:

- User access through a web browser.
- Application hosting.
- SSH honeypot deployment.
- HTTP/HTTPS honeypot deployment.
- Database storage.
- Communication between deployment nodes.

## 10. Related Documentation

- [Context Diagram](../context-diagram/README.md)
- [Use Case Diagram](../use-case-diagram/README.md)
- [Activity Diagram](../activity-diagram/README.md)
- [Sequence Diagram](../sequence-diagram/README.md)
- [Class Diagram](../class-diagram/README.md)
- [Component Diagram](../component-diagram/README.md)
- [ER Diagram](../er-diagram/README.md)

---

**Project:** Honeypot-as-a-Service (HaaS)  
**Document:** Deployment Diagram  
**Version:** 1.0  
**Status:** Proposed MVP Architecture
