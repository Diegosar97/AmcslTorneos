# AMCSL — Software de Torneos

Versión inicial (MVP) del software especificado en `torneos_amcsl_v3_2.pdf`.

Este MVP cubre los **bloques 1 a 5** de la especificación:

1. Usuarios, roles y autenticación (registro, activación por email, login con selector de rol, bloqueo por intentos)
2. Catálogos paramétricos administrados por Admin (deportes, posiciones, estadísticas, géneros, rangos de edad, tipos de sesión)
3. Equipos, entrenadores y jugadores (con las reglas de pertenencia y coherencia por deporte)
4. Creación de torneos (con validaciones de fechas, formato, estadísticas, reglas de desempate)
5. Máquina de estados del torneo y transiciones permitidas

El resto de bloques (6-18) queda como siguiente iteración: invitaciones/lista de espera, convocatorias, árbitros, sorteo, actas, tabla de posiciones, entrenamientos, agregaciones, perfiles públicos, reportes, borrado lógico universal, auditoría global, ELO y manejo de zona horaria.

> Nota: el borrado lógico, la auditoría y el manejo UTC↔America/Bogota ya están **preparados a nivel de base** (mixins y middleware) para no tener que refactorizar después.

---

## Stack

- **Backend:** Python 3.11+, Django 5, Django REST Framework, SimpleJWT, SQLite
- **Frontend:** React 18 + Vite + React Router + Axios + Tailwind
- **Zona horaria:** todo en UTC en BD, `America/Bogota` en UI (etiquetado "hora Colombia")

---

## Cómo ejecutarlo localmente

### 1) Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py makemigrations accounts catalogos equipos torneos
python manage.py migrate
python manage.py seed_catalogos      # carga catálogos base (deportes, posiciones, etc.)
python manage.py createsuperuser     # crea tu usuario Admin
python manage.py runserver
```

API disponible en `http://localhost:8000/api/`
Admin de Django en `http://localhost:8000/admin/`

### 2) Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

UI en `http://localhost:5173`

---

## Cómo subirlo a GitHub

Desde la raíz del proyecto:

```bash
git init
git add .
git commit -m "Initial commit: AMCSL MVP (bloques 1-5)"
git branch -M main
# crea el repo vacío en github.com (sin README ni .gitignore)
git remote add origin https://github.com/<tu-usuario>/amcsl-torneos.git
git push -u origin main
```

El `.gitignore` ya está configurado para excluir `.venv`, `node_modules`, `db.sqlite3`, `.env`, etc.

---

## Estructura

```
amcsl/
├── backend/
│   ├── amcsl/              # proyecto Django (settings, urls)
│   ├── accounts/           # usuarios, roles, auth, activación
│   ├── catalogos/          # catálogos paramétricos del Admin
│   ├── equipos/            # equipos, entrenadores, jugadores
│   ├── torneos/            # torneos y máquina de estados
│   ├── core/               # mixins de auditoría/borrado lógico, utilidades
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── api/
│   │   └── contexts/
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Usuarios de prueba sugeridos

Tras `createsuperuser` podrás entrar al admin. Desde la UI del frontend también puedes:

- Autoregistrarte como **Dueño de equipo** u **Organizador** (no requieren activación por email externo).
- Como Dueño crear Entrenadores y Jugadores (se "envía" link de activación — en modo DEV aparece impreso en la consola del backend).
- Como Organizador invitar Árbitros (misma mecánica de activación).

## Limitaciones conocidas en esta versión

- El envío de correo está en modo `console` (se imprime en la terminal del backend). Basta cambiar `EMAIL_BACKEND` en `settings.py` para producción.
- No se implementan aún: convocatoria de jugadores, invitación de equipos, árbitros, sorteo, actas, ELO, reportes.
- El frontend es funcional pero minimalista — prioriza claridad sobre estética.
# AmcslTorneos
