# Security Policy

## Supported Use

Radiology Copilot is a research and educational project. It is not intended for
clinical diagnosis, treatment decisions, or production handling of protected
health information.

## Reporting a Vulnerability

Please open a private security advisory in GitHub or contact the repository
owner directly. Include:

- A concise description of the issue.
- Steps to reproduce or proof of concept details.
- Affected services, versions, and configuration.
- Any known mitigations.

## Data Handling Expectations

- Do not commit `.env` files, access tokens, private keys, DICOM files, real
  patient data, or model checkpoints containing proprietary data.
- Use pseudonymous study identifiers in local development.
- Rotate any secret that may have been committed or exposed in logs.

## Production Hardening Notes

Before any production-like deployment, replace demo authentication, restrict
CORS, enforce TLS, configure secret management, add audit logging, and complete
medical-device, privacy, and security reviews appropriate for the deployment
jurisdiction.
