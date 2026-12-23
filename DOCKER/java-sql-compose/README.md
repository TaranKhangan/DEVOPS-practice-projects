# Java + MySQL Multi-Container Application

## Project Overview

This project demonstrates how to run a Java Spring Boot application and a MySQL database in separate Docker containers using Docker Compose.

The Java application handles HTTP requests, while MySQL stores application data. Both containers communicate through a Docker Compose network.

## Architecture

```text
              User / Browser
                    |
                    | HTTP Request
                    v
          Java Spring Boot App
             (Port 8080)
                    |
                    | JDBC Connection
                    v
              MySQL Database
               (Port 3306)
```

## Project Structure

```text
java-mysql-compose/
│
├── src/
│   └── main/
│       ├── java/
│       │   └── com/example/demo/
│       │       └── DemoApplication.java
│       │
│       └── resources/
│           └── application.properties
│
├── pom.xml
├── Dockerfile
├── docker-compose.yml
└── README.md
```

### File Explanation

| File | Purpose |
|---|---|
| `DemoApplication.java` | Main Spring Boot application and REST endpoints |
| `application.properties` | Application and database connection configuration |
| `pom.xml` | Manages Java dependencies and Maven build configuration |
| `Dockerfile` | Defines how the Java application Docker image is built |
| `docker-compose.yml` | Defines and manages the Java and MySQL containers |
| `README.md` | Project documentation |

## Technologies Used

- Java 17
- Spring Boot
- Maven
- MySQL
- Docker
- Docker Compose

## Application Endpoints

| Endpoint | Description |
|---|---|
| `/` | Checks whether the Java application is running |
| `/hello` | Returns a welcome message |

## How It Works

1. Docker Compose creates a network for the application containers.
2. MySQL starts inside its own container.
3. The Java application starts inside another container.
4. The Java application connects to MySQL using JDBC.
5. The application communicates with the database using the internal Docker network.
6. Users access the Java application through port `8080`.

**Important:** Inside the Docker network, the Java application should use the MySQL service name as its database hostname, not `localhost`.

## Learning Objectives

Through this project, I aim to understand:

- How to containerize a Java application.
- How to run multiple containers using Docker Compose.
- How containers communicate with each other.
- How to configure environment variables.
- How to connect a Spring Boot application with MySQL.
- How to manage persistent database storage using Docker volumes.
- How to build and push Docker images to Docker Hub.

## Project Status

🚧 In Progress — Building the Java application and preparing the Docker environment.

## For Testing

`curl http://localhost:8080/`
`curl http://localhost:8080/hello`
