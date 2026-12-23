{{/*
Expand the name of the chart.
*/}}
{{- define "pokebuddy.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
*/}}
{{- define "pokebuddy.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Create chart name and version as used by the chart label.
*/}}
{{- define "pokebuddy.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels
*/}}
{{- define "pokebuddy.labels" -}}
helm.sh/chart: {{ include "pokebuddy.chart" . }}
{{ include "pokebuddy.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels
*/}}
{{- define "pokebuddy.selectorLabels" -}}
app.kubernetes.io/name: {{ include "pokebuddy.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Create the name of the service account to use.
*/}}
{{- define "pokebuddy.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "pokebuddy.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/*
Determine whether the chart should render a Secret for the Gemini API key.
*/}}
{{- define "pokebuddy.createSecret" -}}
{{- if and (eq .Values.gemini.authMode "api-key") (empty .Values.gemini.apiKey.existingSecret) (not (empty .Values.gemini.apiKey.value)) -}}
true
{{- end -}}
{{- end }}

{{/*
Resolve the Secret name holding GEMINI_API_KEY.
*/}}
{{- define "pokebuddy.secretName" -}}
{{- if not (empty .Values.gemini.apiKey.existingSecret) -}}
{{- .Values.gemini.apiKey.existingSecret -}}
{{- else -}}
{{- include "pokebuddy.fullname" . -}}
{{- end -}}
{{- end }}
