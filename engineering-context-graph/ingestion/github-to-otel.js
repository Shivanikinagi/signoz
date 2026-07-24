const { trace, SpanKind, SpanStatusCode } = require('@opentelemetry/api')

class GitHubToOTelConverter {
  constructor(tracer) {
    this.tracer = tracer
  }

  convertPushEvent(payload) {
    const repo = payload.repository?.full_name || 'unknown'
    const ref = payload.ref || ''
    const branch = ref.replace('refs/heads/', '')

    return payload.commits?.map((commit) => ({
      eventType: 'commit',
      name: `commit ${commit.id?.substring(0, 7)}`,
      timestamp: new Date(commit.timestamp || payload.head_commit?.timestamp).getTime(),
      attributes: {
        'event.type': 'commit',
        'git.commit.sha': commit.id,
        'git.commit.message': commit.message?.split('\n')[0],
        'git.commit.author': commit.author?.name || payload.pusher?.name,
        'git.commit.author.email': commit.author?.email || payload.pusher?.email,
        'git.branch': branch,
        'git.repository': repo,
        'deployment.environment': process.env.DEPLOY_ENV || 'production',
      },
    })) || []
  }

  convertPullRequestEvent(payload) {
    if (payload.action !== 'closed' || !payload.pull_request?.merged) return []

    const pr = payload.pull_request
    return [
      {
        eventType: 'pr_merge',
        name: `PR #${pr.number}: ${pr.title}`,
        timestamp: new Date(pr.merged_at || pr.updated_at).getTime(),
        attributes: {
          'event.type': 'pr_merge',
          'pr.number': pr.number,
          'pr.title': pr.title,
          'pr.author': pr.user?.login,
          'pr.url': pr.html_url,
          'pr.base_branch': pr.base?.ref,
          'pr.head_branch': pr.head?.ref,
          'git.commit.sha': pr.merge_commit_sha,
          'git.repository': payload.repository?.full_name || 'unknown',
          'deployment.environment': process.env.DEPLOY_ENV || 'production',
        },
      },
    ]
  }

  convertDeploymentEvent(payload) {
    const deployment = payload.deployment || payload
    return [
      {
        eventType: 'deploy',
        name: `deploy ${deployment.environment || 'production'}`,
        timestamp: new Date(deployment.created_at || deployment.updated_at || Date.now()).getTime(),
        attributes: {
          'event.type': 'deploy',
          'deployment.id': deployment.id || deployment.deployment_id,
          'deployment.environment': deployment.environment || process.env.DEPLOY_ENV || 'production',
          'deployment.version': deployment.version || process.env.DEPLOY_VERSION || 'latest',
          'deployment.sha': deployment.sha || payload.sha,
          'deployment.creator': deployment.creator?.login || payload.deployer?.login,
          'deployment.url': deployment.url,
          'deployment.status': deployment.status || payload.action || 'success',
          'git.repository': payload.repository?.full_name || 'unknown',
        },
      },
    ]
  }

  emitSpans(events) {
    return events.map((event) => {
      const startTime = event.timestamp
      const span = this.tracer.startSpan(event.name, {
        kind: SpanKind.INTERNAL,
        startTime,
        attributes: event.attributes,
      })
      span.setStatus({ code: SpanStatusCode.OK })
      span.end(startTime + 1)
      return span
    })
  }
}

module.exports = GitHubToOTelConverter
