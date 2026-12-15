
#374 pilot. The hosted 374 workflow 49607269199 ended before creating a job. Its only runner.environment reference was under jobs.fit.env, where GitHub does not make the runner context available. Place the hosted-environment check in each relevant step instead, retaining the explicit hosted-only guards. No driver or desktop was touched by that failed validation.
