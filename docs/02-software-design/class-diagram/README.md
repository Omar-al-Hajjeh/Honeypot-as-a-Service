# Class Diagram – Honeypot-as-a-Service (HaaS)

## Overview

This directory contains the UML Class Diagram for the Honeypot-as-a-Service (HaaS) platform.

The Class Diagram represents the static structure of the system, including its main classes, attributes, methods, and relationships.

It provides a structural overview of how the different components of the HaaS platform are organized.

## Purpose

The purpose of this diagram is to:

- Identify the main classes of the system.
- Define class attributes and operations.
- Illustrate relationships between classes.
- Represent inheritance and dependencies.
- Provide a foundation for backend implementation and database design.

## Main Classes

The Class Diagram includes the following classes:

| Class | Responsibility |
|---|---|
| User | Manages user accounts and authentication. |
| Honeypot | Abstract base class for honeypot types. |
| SSHHoneypot | Represents SSH honeypot instances. |
| HTTPHoneypot | Represents HTTP/HTTPS honeypot instances. |
| Deployment | Manages honeypot deployment operations. |
| AttackEvent | Stores captured attack events. |
| Alert | Represents system notifications. |
| LogManager | Collects and manages honeypot logs. |

## Diagram

### HaaS Class Diagram

![HaaS Class Diagram](class-diagram.png)

## Relationships

The diagram illustrates several UML relationships:

- **Inheritance:** SSHHoneypot and HTTPHoneypot inherit from the Honeypot abstract class.
- **Association:** Users own honeypots and request deployments.
- **Association:** Honeypots are associated with deployment records.
- **Association:** Honeypots generate attack events.
- **Association:** Attack events can trigger alerts.
- **Dependency:** LogManager manages attack events and monitors honeypots.

## Technologies Used

- UML (Unified Modeling Language)
- PlantUML

## File Structure

```text
class-diagram/
├── README.md
├── class-diagram.puml
└── class-diagram.png
```

## Notes

This Class Diagram represents the initial domain-level structure of the HaaS MVP. It will be refined during implementation according to the selected backend architecture and database design.