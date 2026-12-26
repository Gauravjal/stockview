FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY backend/pom.xml .
COPY backend/src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /build/target/stockview-api-1.0.0.jar app.jar
CMD ["sh", "-c", "exec java -Dserver.port=${PORT:-10000} -jar /app/app.jar"]
