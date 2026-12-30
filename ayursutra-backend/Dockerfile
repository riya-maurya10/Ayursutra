# Stage 1: Build Spring Boot application JAR
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY maven-settings.xml /root/.m2/settings.xml
COPY pom.xml .
RUN mvn -B -s /root/.m2/settings.xml dependency:go-offline

COPY src ./src
RUN mvn -B -s /root/.m2/settings.xml clean package -DskipTests

# Stage 2: Lightweight Java 21 runtime
FROM eclipse-temurin:21-jre
WORKDIR /app

RUN groupadd --system appgroup && useradd --system --gid appgroup appuser \
    && mkdir -p /app/uploads/staff-documents \
    && chown -R appuser:appgroup /app

COPY --from=build --chown=appuser:appgroup /app/target/*.jar /app/app.jar

USER appuser

ENV PORT=9999
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0"

EXPOSE 9999

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-9999} -jar /app/app.jar"]
