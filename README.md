# sqs-dlq-rescuer

Move messages from an AWS SQS dead-letter queue (DLQ) back to the main queue.

## Requirements

- [Node.js](https://nodejs.org/) 18 or newer

## Install

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and set at least:

- `AWS_REGION` — region where the queues exist
- `MAIN_QUEUE_URL` — URL of the destination queue
- `DLQ_QUEUE_URL` — URL of the DLQ to drain

AWS credentials are optional if you already use the default provider chain (`~/.aws/credentials`, environment variables, IAM role on EC2/Lambda, etc.). See `.env.example` for optional tuning (FIFO settings, polling limits, dry-run).

### Operating modes

Behavior is controlled by `DRY_RUN` (default `false`):

| Mode                  | Env                | What it does                                                                                                                                                     |
| --------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Redrive** (default) | `DRY_RUN=false`    | Sends each DLQ message to `MAIN_QUEUE_URL`, then deletes it from the DLQ.                                                                                        |
| **Dry run**           | `DRY_RUN=true`     | Logs what would be sent (message id and body preview). No `SendMessage` or `DeleteMessage`—messages remain in the DLQ and reappear after the visibility timeout. |

## Run

```bash
npm run rescuer
```

## Tests

Unit tests use the built-in [`node:test`](https://nodejs.org/api/test.html) runner:

```bash
npm test
```
