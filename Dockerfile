# ---- Build stage: restore + publish the API ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/CitiBall.Api/CitiBall.Api.csproj -c Release -o /app/publish

# ---- Runtime stage: small ASP.NET image ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
# tzdata makes sure the "Asia/Manila" time zone can be found
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/publish .
# Program.cs reads the PORT environment variable (Render sets it)
ENTRYPOINT ["dotnet", "CitiBall.Api.dll"]
