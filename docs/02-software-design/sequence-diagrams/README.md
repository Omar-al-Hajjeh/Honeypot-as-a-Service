# Sequence Diagrams – Honeypot-as-a-Service (HaaS)

## Overview

This directory contains the UML Sequence Diagrams for the Honeypot-as-a-Service (HaaS) platform.

Sequence Diagrams illustrate how system components and external actors interact over time to perform specific operations. They describe the order of messages exchanged between users, the frontend, backend services, the database, and honeypot instances.

## Purpose

The purpose of these diagrams is to:

- Illustrate the interaction between system components.
- Describe the sequence of operations for important system functionalities.
- Understand communication between the frontend, backend, and database.
- Identify the responsibilities of each component.
- Support implementation and system development.

## Main Scenarios

The Sequence Diagrams cover the following scenarios:

1. **User Authentication:** Describes the login process and user authentication.
2. **Honeypot Deployment:** Illustrates how a user requests and deploys an SSH or HTTP/HTTPS honeypot.
3. **Attack Monitoring:** Shows how attack events are collected and processed.
4. **Log Management:** Describes how users retrieve and view captured attack logs.
5. **Alert Management:** Illustrates how the system generates and delivers alerts.

## Diagram

### Honeypot Deployment Sequence Diagram

![Honeypot Deployment Sequence Diagram](sequence-diagram.png)

## Technologies Used

- UML (Unified Modeling Language)
- PlantUML


## Notes

These diagrams represent the expected interactions within the HaaS MVP and serve as a reference for backend implementation and system integration.