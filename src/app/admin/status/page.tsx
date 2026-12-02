import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  getServiceStatusReport,
  healthReportGaps,
  uncheckableServices,
} from '@/lib/server/admin-status'
import { Badge } from '@/components/ui/badge'
import { RefreshButton } from './refresh-button'
import type { ServiceState } from '@/features/admin/types'
import { requirePlatformAdmin } from '@/lib/server/admin'

export const metadata = {
  title: 'Service Status',
}

const stateBadge: Record<
  ServiceState,
  {
    label: string
    variant: 'secondary' | 'destructive' | 'outline'
    className?: string
  }
> = {
  operational: {
    label: 'Operational',
    variant: 'secondary',
    className: 'bg-success text-success-foreground',
  },
  degraded: {
    label: 'Degraded',
    variant: 'secondary',
    className: 'bg-warning text-warning-foreground',
  },
  unavailable: { label: 'Unavailable', variant: 'destructive' },
  unknown: { label: 'Unknown', variant: 'outline' },
}

const overallBadge: Record<
  'ok' | 'degraded' | 'down',
  { label: string; state: ServiceState }
> = {
  ok: { label: 'All services operational', state: 'operational' },
  degraded: { label: 'Some services degraded', state: 'degraded' },
  down: { label: 'Services unavailable', state: 'unavailable' },
}

const formatUptime = (seconds: number): string => {
  if (seconds < 60) {
    return 'under a minute'
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} min`
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)} h`
  }
  return `${Math.floor(seconds / 86400)} d`
}

const formatCheckedAt = (iso: string): string =>
  `${iso.replace('T', ' ').slice(0, 19)} UTC`

export default async function ServiceStatusPage(): Promise<React.JSX.Element> {
  await requirePlatformAdmin()
  const report = await getServiceStatusReport()

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Service status</h2>
          <p className="text-muted-foreground text-sm">
            {report.source === 'platform-health'
              ? "Health reported by the platform itself: each service's reply to a NATS ping and its readiness probe, collected by the API gateway."
              : 'Whether Studio can reach each platform service through the API gateway. This platform has no health endpoint, so these are reachability checks, not full health checks: each calls a read-only endpoint the service answers. A failure can mean the service is down or that it returned an error.'}
          </p>
        </div>
        <RefreshButton />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Checked services</CardTitle>
            {report.overall ? (
              <Badge
                variant={stateBadge[overallBadge[report.overall].state].variant}
                className={
                  stateBadge[overallBadge[report.overall].state].className
                }
              >
                {overallBadge[report.overall].label}
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            Last checked {formatCheckedAt(report.checkedAt)}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-border divide-y">
            {report.checks.map((check) => (
              <li
                key={check.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium">{check.name}</p>
                  {check.covers ? (
                    <p className="text-muted-foreground text-xs">
                      {check.covers}
                    </p>
                  ) : null}
                  {report.source === 'inferred' ? (
                    <p className="text-muted-foreground font-mono text-xs break-all">
                      {check.probe}
                    </p>
                  ) : null}
                  <p className="text-muted-foreground text-xs">
                    {check.detail}
                    {check.uptimeSeconds !== undefined
                      ? ` Up ${formatUptime(check.uptimeSeconds)}.`
                      : ''}
                  </p>
                  {check.dependencies?.length ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {check.dependencies.map((dependency) => (
                        <Badge
                          key={dependency.name}
                          variant={
                            dependency.status === 'up' ||
                            dependency.status === 'ok'
                              ? 'secondary'
                              : 'outline'
                          }
                        >
                          {dependency.name}: {dependency.status}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {check.latencyMs !== undefined ? (
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {check.latencyMs} ms
                    </span>
                  ) : null}
                  <Badge
                    variant={stateBadge[check.state].variant}
                    className={stateBadge[check.state].className}
                  >
                    {stateBadge[check.state].label}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Not checked</CardTitle>
          <CardDescription>
            These cannot be checked from the admin console. Their absence above
            does not mean they are healthy.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-border divide-y">
            {(report.source === 'platform-health'
              ? healthReportGaps
              : uncheckableServices
            ).map((service) => (
              <li key={service.name} className="py-3 first:pt-0 last:pb-0">
                <p className="text-sm font-medium">{service.name}</p>
                <p className="text-muted-foreground text-xs">
                  {service.reason}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
