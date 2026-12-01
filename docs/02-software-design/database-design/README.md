# Entity Relationship Diagram (ERD) – Honeypot-as-a-Service (HaaS)

## Overview

This directory contains the Entity Relationship Diagram (ERD) for the Honeypot-as-a-Service (HaaS) platform.

The ERD represents the logical database structure of the system, including its entities, attributes, primary keys, foreign keys, and relationships.

It provides a clear overview of how system data is organized, stored, and connected.

## Purpose

The purpose of this diagram is to:

- Identify the main database entities.
- Define the attributes of each entity.
- Identify Primary Keys (PK) and Foreign Keys (FK).
- Illustrate relationships between database entities.
- Define cardinalities between entities.
- Provide a foundation for database implementation.

## Main Entities

The ERD includes the following entities:

| Entity | Responsibility |
|---|---|
| User | Stores customer and administrator account information. |
| Honeypot | Stores honeypot instances and configurations. |
| HoneypotType | Defines supported honeypot types, including SSH and HTTP/HTTPS. |
| Deployment | Tracks honeypot deployment operations and history. |
| AttackEvent | Stores events captured by honeypot instances. |
| Alert | Stores notifications generated from attack events. |

## Relationships

The diagram illustrates the following relationships:

- **User – Honeypot:** One user can own multiple honeypots.
- **HoneypotType – Honeypot:** One honeypot type can be assigned to multiple honeypots.
- **User – Deployment:** One user can request multiple deployments.
- **Honeypot – Deployment:** One honeypot can have multiple deployment records.
- **Honeypot – AttackEvent:** One honeypot can generate multiple attack events.
- **AttackEvent – Alert:** One attack event can trigger multiple alerts.
- **User – Alert:** One user can receive multiple alerts.

## Diagram

### HaaS Entity Relationship Diagram

![HaaS Entity Relationship Diagram](erd-diagram.png)

## Database Design Concepts

The ERD uses the following database concepts:

- **Primary Key (PK):** Uniquely identifies each record in an entity.
- **Foreign Key (FK):** Establishes relationships between entities.
- **One-to-Many Relationship (1:N):** Represents an entity associated with multiple records in another entity.
- **Data Types:** Defines the type of information stored in each attribute.

## Technologies Used

- ERD (Entity Relationship Diagram)
- PlantUML
- Relational Database Design

## File Structure

```text
er-diagram/
├── README.md
├── erd-diagram.puml
└── erd-diagram.png
```

## Notes

This ERD represents the initial logical database design for the HaaS MVP. It will serve as a reference for implementing the database schema and establishing relationships between system entities.

Additional constraints, indexes, deletion rules, and database-specific configurations will be defined during implementation.