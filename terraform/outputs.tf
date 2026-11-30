output "cashpilot_url" {
  description = "CashPilot in your browser"
  value       = "http://localhost:${var.app_host_port}"
}

output "grafana_url" {
  description = "Grafana (user: admin)"
  value       = "http://localhost:${var.grafana_host_port}"
}

output "kubeconfig_path" {
  description = "export KUBECONFIG=<this path> to use kubectl on the cluster"
  value       = kind_cluster.cashpilot.kubeconfig_path
}

output "seed_command" {
  description = "Load the demo data once"
  value       = "kubectl -n cashpilot exec deploy/cashpilot -- env NODE_ENV=development npm run db:seed"
}
