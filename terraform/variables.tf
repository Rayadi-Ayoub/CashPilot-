variable "cluster_name" {
  description = "Name of the local kind cluster"
  type        = string
  default     = "cashpilot"
}

variable "image_repository" {
  description = "CashPilot Docker image name"
  type        = string
  default     = "cashpilot"
}

variable "image_tag" {
  description = "CashPilot Docker image tag"
  type        = string
  default     = "local"
}

variable "app_host_port" {
  description = "Port on your machine for CashPilot (http://localhost:<port>)"
  type        = number
  default     = 8080
}

variable "grafana_host_port" {
  description = "Port on your machine for Grafana (http://localhost:<port>)"
  type        = number
  default     = 3030
}

variable "grafana_admin_password" {
  description = "Grafana admin password (put it in terraform.tfvars, never commit it)"
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.grafana_admin_password) >= 8
    error_message = "grafana_admin_password must be at least 8 characters."
  }
}

variable "kube_prometheus_stack_version" {
  description = "Chart version of kube-prometheus-stack (null = latest)"
  type        = string
  default     = null
}
