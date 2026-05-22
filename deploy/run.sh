#!/bin/bash

# =============================================================================
# Radiology Copilot - Setup and Run Script
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "╔═══════════════════════════════════════════════════════════════════════╗"
echo "║                     RADIOLOGY COPILOT SETUP                           ║"
echo "╚═══════════════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Check for Docker
check_docker() {
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}Error: Docker is not installed.${NC}"
        echo "Please install Docker from https://docs.docker.com/get-docker/"
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        echo -e "${RED}Error: Docker daemon is not running.${NC}"
        echo "Please start Docker Desktop or the Docker service."
        exit 1
    fi
    
    echo -e "${GREEN}✓ Docker is available${NC}"
}

# Check for NVIDIA GPU
check_gpu() {
    if command -v nvidia-smi &> /dev/null; then
        echo -e "${GREEN}✓ NVIDIA GPU detected${NC}"
        nvidia-smi --query-gpu=name,memory.total --format=csv,noheader
    else
        echo -e "${YELLOW}⚠ No NVIDIA GPU detected - ML service will run in CPU mode${NC}"
    fi
}

# Check for Docker Compose
check_compose() {
    if docker compose version &> /dev/null; then
        COMPOSE_CMD="docker compose"
    elif command -v docker-compose &> /dev/null; then
        COMPOSE_CMD="docker-compose"
    else
        echo -e "${RED}Error: Docker Compose is not installed.${NC}"
        exit 1
    fi
    echo -e "${GREEN}✓ Docker Compose is available${NC}"
}

# Setup environment
setup_env() {
    if [ ! -f "deploy/.env" ]; then
        echo -e "${YELLOW}Creating .env file from template...${NC}"
        cp deploy/.env.example deploy/.env
        echo -e "${GREEN}✓ Environment file created${NC}"
        echo -e "${YELLOW}⚠ Please review deploy/.env and update secrets before production use${NC}"
    else
        echo -e "${GREEN}✓ Environment file exists${NC}"
    fi
}

# Build and run
build_and_run() {
    echo -e "\n${BLUE}Building and starting services...${NC}"
    cd deploy
    
    # Check if GPU is available and modify compose if needed
    if command -v nvidia-smi &> /dev/null; then
        $COMPOSE_CMD up --build -d
    else
        echo -e "${YELLOW}Running without GPU support...${NC}"
        # Use CPU-only configuration
        $COMPOSE_CMD -f docker-compose.yml up --build -d postgres backend frontend
    fi
    
    cd ..
}

# Show status
show_status() {
    echo -e "\n${BLUE}Service Status:${NC}"
    cd deploy
    $COMPOSE_CMD ps
    cd ..
    
    echo -e "\n${GREEN}╔═══════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                     RADIOLOGY COPILOT IS RUNNING                      ║${NC}"
    echo -e "${GREEN}╚═══════════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "  Frontend:    ${BLUE}http://localhost:3000${NC}"
    echo -e "  Backend API: ${BLUE}http://localhost:3001${NC}"
    echo -e "  ML Service:  ${BLUE}http://localhost:8000${NC}"
    echo ""
    echo -e "  To view logs:  ${YELLOW}cd deploy && docker compose logs -f${NC}"
    echo -e "  To stop:       ${YELLOW}cd deploy && docker compose down${NC}"
    echo ""
}

# Main
main() {
    case "${1:-}" in
        "up"|"start"|"")
            check_docker
            check_gpu
            check_compose
            setup_env
            build_and_run
            show_status
            ;;
        "down"|"stop")
            cd deploy
            $COMPOSE_CMD down
            echo -e "${GREEN}Services stopped${NC}"
            ;;
        "logs")
            cd deploy
            $COMPOSE_CMD logs -f ${2:-}
            ;;
        "build")
            cd deploy
            $COMPOSE_CMD build
            ;;
        "status"|"ps")
            cd deploy
            $COMPOSE_CMD ps
            ;;
        *)
            echo "Usage: $0 [command]"
            echo ""
            echo "Commands:"
            echo "  up|start    Build and start all services (default)"
            echo "  down|stop   Stop all services"
            echo "  logs        View logs (optionally specify service name)"
            echo "  build       Build images without starting"
            echo "  status|ps   Show service status"
            ;;
    esac
}

main "$@"
