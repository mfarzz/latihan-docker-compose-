# syntax=docker/dockerfile:1
ARG DOTNET_VERSION=10.0

FROM mcr.microsoft.com/dotnet/sdk:${DOTNET_VERSION} AS build
WORKDIR /src
COPY DockerLab.csproj ./
RUN dotnet restore DockerLab.csproj
COPY Program.cs ./
RUN dotnet publish DockerLab.csproj -c Release -o /out --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:${DOTNET_VERSION} AS final
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
ENV ASPNETCORE_HTTP_PORTS=8080
WORKDIR /app
COPY --from=build /out ./
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "DockerLab.dll"]
