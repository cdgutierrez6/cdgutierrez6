#!/usr/bin/env bash
# Publica la floristería en Google Cloud Run, en un proyecto SOLO para ella.
# Pensado para Cloud Shell (https://shell.cloud.google.com).
# No toca otros proyectos: cada comando lleva --project y no cambia la configuración de gcloud.
set -euo pipefail

SERVICIO=floristeria
REGION=us-east4
MEMORIA="$HOME/.floristeria-proyecto" # para actualizar la misma página la próxima vez
CARPETA="$(cd "$(dirname "$0")" && pwd)"

decir() { printf '\n▶ %s\n' "$*"; }
confirmar() {
  local respuesta
  read -r -p "$1 (s/n): " respuesta
  [[ "$respuesta" == [sS]* ]]
}
parar() { printf '\n%s\n' "$*"; exit 1; }

command -v gcloud >/dev/null || parar "Aquí no está gcloud. Abre https://shell.cloud.google.com"
CUENTA="$(gcloud auth list --filter=status:ACTIVE --format='value(account)')"
[[ -n "$CUENTA" ]] || parar "Primero inicia sesión: gcloud auth login"
echo "Cuenta de Google: $CUENTA"

PROYECTO="$(cat "$MEMORIA" 2>/dev/null || true)"
[[ -n "$PROYECTO" ]] || PROYECTO="floristeria-$(date +%s | tail -c 7)"
[[ "$PROYECTO" == floristeria-* ]] || parar "El proyecto guardado ($PROYECTO) no es de la floristería. Borra $MEMORIA"

if ! gcloud projects describe "$PROYECTO" >/dev/null 2>&1; then
  confirmar "¿Creo un proyecto nuevo y aparte llamado $PROYECTO?" || parar "No se creó nada."
  gcloud projects create "$PROYECTO" --name="Floristeria"
fi
echo "$PROYECTO" >"$MEMORIA"

if [[ "$(gcloud billing projects describe "$PROYECTO" --format='value(billingEnabled)')" != True ]]; then
  FACTURA="$(gcloud billing accounts list --filter=open=true --format='value(name.basename())' --limit=1)"
  [[ -n "$FACTURA" ]] || parar "No veo una cuenta de facturación activa: https://console.cloud.google.com/billing"
  confirmar "¿Vinculo tu facturación ($FACTURA) a $PROYECTO? Puede generar cobros" || parar "No se publicó nada."
  gcloud billing projects link "$PROYECTO" --billing-account="$FACTURA"
fi

decir "Activando los servicios (tarda un par de minutos)"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project="$PROYECTO"

# Un proyecto nuevo necesita este permiso para poder compilar la página.
NUMERO="$(gcloud projects describe "$PROYECTO" --format='value(projectNumber)')"
gcloud projects add-iam-policy-binding "$PROYECTO" --condition=None \
  --member="serviceAccount:${NUMERO}-compute@developer.gserviceaccount.com" --role=roles/run.builder >/dev/null

publicar() {
  gcloud run deploy "$SERVICIO" --source "$CARPETA" --project="$PROYECTO" --region="$REGION" \
    --allow-unauthenticated --min-instances=0 --max-instances=2 --quiet
}
decir "Publicando"
if ! publicar; then
  decir "Falló. Los permisos nuevos a veces tardan: espero un minuto y lo intento otra vez"
  sleep "${ESPERA:-60}"
  publicar
fi

decir "Listo. Tu floristería está en:"
gcloud run services describe "$SERVICIO" --project="$PROYECTO" --region="$REGION" --format='value(status.url)'
