## Para el entorno virtual para el Backend
**Para crear el entorno virtual**
```bash
python3 -m venv venv
```

**Para entrar al entorno virtual**
```bash
source venv/bin/activate
```

**Para instalar las dependencias**
```bash
pip install -r requirements.txt
```

## Para ejecutar el servidor del backend
```bash
uvicorn app.main:app --reload
```

**Para ver las peticiones**
```bash
http://localhost:8000/docs
```

**Para ver los sprits creados**
```bash
http://localhost:8000/api/sprits
```

## Para ejecutar el seed con los datos de los Sprits
```bash
python3 -m app.seed
```

## Para los datos creados de los Sprits
```bash
python3 -m app.limpiarSprits
```

## Ejecutar un script .sql
**Estando en el directorio /database**
```bash
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB < 001_tablas.sql
```

## Ejecutar solamente un container del Docker Compose
```bash
docker run -e 'ACCEPT_EULA=Y' -e 'SA_PASSWORD=YourStrong!Passw0rd' \
   -p 1433:1433 -d mcr.microsoft.com/mssql/server:2022-latest
```

## Rehacer la base de datos con cambios en la seed y/o de los atributos
```bash
# 1. Detener todo
docker compose down

# 2. Eliminar el volumen de la base de datos
docker compose down -v

# 3. Reconstruir todo
docker compose up -d --build

# 4. Crear la base de datos
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -Q "CREATE DATABASE FORTNITEDB"

# 5. Verificar que la base de datos se creó
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -Q "SELECT name FROM sys.databases WHERE name = 'FORTNITEDB'"

# 6. Ejecutar el script de creación de tablas
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB < database/001_tablas.sql

# 7. Verificar que las tablas se crearon
# Tabla de Sprites
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'sprits' ORDER BY ORDINAL_POSITION"

# Tabla de Cantidad de Polvo de Espíritu
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'cantidadPolvoEspiritu' ORDER BY ORDINAL_POSITION"

# Tabla de Material
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'material' ORDER BY ORDINAL_POSITION"

# Tabla de Nombres de Sprites
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'nombresSprites' ORDER BY ORDINAL_POSITION"

# Tabla de Orden Default
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'ordenDefault' ORDER BY ORDINAL_POSITION"

# Tabla de Orden Default
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'ordenRareza' ORDER BY ORDINAL_POSITION"

# Tabla de Método de Subida de Nivel para los Espíritus
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'metodoSubidaNivel' ORDER BY ORDINAL_POSITION"

# 6. Ejecutar el seed
docker exec -it backend_fortnite_sprits python -m app.seed
```

## Para detener o parar un momento los contenedores
```bash
# Para apagar sin perder datos
docker compose down

# Para iniciar de nuevo después de down
docker compose up -d

# Para solo pausar
docker compose stop

# Para iniciar de nuevo después de stop
docker compose start
```

## Para eliminar una tabla de la base de datos
```bash
# Tabla de Sprites
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE sprits;"

# Tabla de Cantidad de Polvo de Espíritu al Extraer
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE cantidadPolvoEspirituExtraer;"

# Tabla de Cantidad de Polvo de Espíritu al Invocar
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE cantidadPolvoEspirituInvocar;"

# Tabla de Materiales
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE material;"

# Tabla de Nombres de Sprites
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE nombresSprites;"

# Tabla de Orden Default
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE ordenDefault;"

# Tabla de Orden Rareza
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE ordenRareza;"

# Tabla de Método de Subida de Nivel para los Espíritus
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DROP TABLE metodoSubidaNivel;"
```

## Para ejecutar el backup completo
``` bash
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB < database/002_backup_completo.sql
```

## Para ejecutar el archivo auxiliar SQL para aplicar algún cambio a base de datos
``` bash
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB < database/003_auxiliar.sql
```

## Para ver los logs del Backend
``` bash
sudo docker compose logs backend --tail 50
```

## Para reiniciar el Backend
``` bash
sudo docker compose restart backend
```

## Para ver que se está ejecutando en determinado puerto
``` bash
sudo lsof -i :1433
sudo lsof -i :1434
```

## Detener SQL Server en WSL
``` bash
# Detener SQL Server en WSL
sudo systemctl stop mssql-server

# Verificar que se detuvo
sudo systemctl status mssql-server
```

## Para eliminar archivos ":Zone.Identifier"
``` bash
find . -name "*:Zone.Identifier" -type f -delete
```

## Para iniciar sesión en GitHub
``` bash
git config --global user.name "Raúl Emanuel Yat Cancinos"
git config --global user.email "3535811510101@ingenieria.usac.edu.gt"
```

## Para verificar datos de una tabla
### Ver los primeros 10
``` bash
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "
SELECT TOP 10 
    id,
    numeroOrden,
    temporada,
    material,
    rareza,
    nivelEspiritu,
    cantidad,
    created_at
FROM cantidadPolvoEspirituExtraer
ORDER BY id;
"
```

### Ver todos los registros
``` bash
docker exec -i db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "
SELECT 
    id,
    numeroOrden,
    temporada,
    material,
    rareza,
    nivelEspiritu,
    cantidad
FROM cantidadPolvoEspirituExtraer
ORDER BY temporada, material, rareza, nivelEspiritu;
" -W -s ","
```

### Borrar un intervalo de datos de una tabla en función del numeroOrden
``` bash
docker exec -it db_fortnite_sprits /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'YourStrong!Passw0rd' -C -d FORTNITEDB -Q "DELETE FROM
cantidadPolvoEspirituExtraer WHERE numeroOrden BETWEEN 101 AND 140;"
```