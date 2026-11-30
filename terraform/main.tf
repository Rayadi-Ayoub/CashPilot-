locals {
  image        = "${var.image_repository}:${var.image_tag}"
  project_root = abspath("${path.module}/..")
}

# 1. Local Kubernetes cluster (kind = Kubernetes in Docker)
resource "kind_cluster" "cashpilot" {
  name           = var.cluster_name
  wait_for_ready = true

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    node {
      role = "control-plane"

      # NodePort 30080 -> CashPilot, 30030 -> Grafana
      extra_port_mappings {
        container_port = 30080
        host_port      = var.app_host_port
        listen_address = "127.0.0.1"
      }
      extra_port_mappings {
        container_port = 30030
        host_port      = var.grafana_host_port
        listen_address = "127.0.0.1"
      }
    }
  }
}

provider "helm" {
  kubernetes {
    host                   = kind_cluster.cashpilot.endpoint
    client_certificate     = kind_cluster.cashpilot.client_certificate
    client_key             = kind_cluster.cashpilot.client_key
    cluster_ca_certificate = kind_cluster.cashpilot.cluster_ca_certificate
  }
}

# 2. Build the image (if missing) and load it into the cluster
resource "null_resource" "load_image" {
  triggers = {
    cluster = kind_cluster.cashpilot.id
    image   = local.image
  }

  provisioner "local-exec" {
    command = <<-EOT
      set -e
      docker image inspect ${local.image} >/dev/null 2>&1 || docker build -t ${local.image} "${local.project_root}"
      kind load docker-image ${local.image} --name ${kind_cluster.cashpilot.name}
    EOT
  }
}

# 3. Monitoring: Prometheus Operator + Prometheus + Grafana
resource "helm_release" "monitoring" {
  name             = "monitoring"
  repository       = "https://prometheus-community.github.io/helm-charts"
  chart            = "kube-prometheus-stack"
  version          = var.kube_prometheus_stack_version
  namespace        = "monitoring"
  create_namespace = true
  timeout          = 900

  values = [yamlencode({
    alertmanager = { enabled = false }
    prometheus = {
      prometheusSpec = {
        # Pick up the ServiceMonitor / PrometheusRule of the CashPilot chart
        serviceMonitorSelectorNilUsesHelmValues = false
        ruleSelectorNilUsesHelmValues           = false
        retention                               = "7d"
      }
    }
    grafana = {
      service = {
        type     = "NodePort"
        nodePort = 30030
      }
      sidecar = {
        dashboards = {
          enabled         = true
          label           = "grafana_dashboard"
          labelValue      = "1"
          searchNamespace = "ALL"
        }
      }
    }
  })]

  set_sensitive {
    name  = "grafana.adminPassword"
    value = var.grafana_admin_password
  }

  depends_on = [kind_cluster.cashpilot]
}

# 4. CashPilot itself, from the Helm chart of this repository
resource "helm_release" "cashpilot" {
  name             = "cashpilot"
  chart            = "${local.project_root}/helm/cashpilot"
  namespace        = "cashpilot"
  create_namespace = true
  timeout          = 600

  values = [yamlencode({
    image = {
      repository = var.image_repository
      tag        = var.image_tag
      pullPolicy = "IfNotPresent"
    }
    service = {
      type     = "NodePort"
      port     = 80
      nodePort = 30080
    }
    metrics = {
      serviceMonitor = { enabled = true }
      prometheusRule = { enabled = true }
    }
    grafanaDashboard = { enabled = true }
  })]

  depends_on = [null_resource.load_image, helm_release.monitoring]
}
