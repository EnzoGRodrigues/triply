# Build: JDK 21 + Maven Wrapper. Dependências numa camada própria (cache entre deploys).
FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY pom.xml mvnw ./
COPY .mvn/ .mvn/
RUN chmod +x mvnw && ./mvnw -q dependency:go-offline
COPY src/ src/
RUN ./mvnw -q -DskipTests package

# Execução: só o JRE, usuário sem privilégios. Flags pensadas para os 512 MB do Render free.
FROM eclipse-temurin:21-jre
RUN groupadd --system app && useradd --system --gid app --no-create-home app
WORKDIR /app
COPY --from=build /build/target/app.jar /app/app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75","-XX:+UseSerialGC","-Xss512k","-jar","/app/app.jar"]
