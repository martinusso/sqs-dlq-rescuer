'use strict'

const { describe, test } = require('node:test')
const assert = require('node:assert/strict')

const { toSendMessageAttributes } = require('../../src/sqs/message-attributes.js')

describe('toSendMessageAttributes', () => {
  test('returns undefined when attrs is undefined', () => {
    assert.equal(toSendMessageAttributes(undefined), undefined)
  })

  test('returns undefined when attrs is null', () => {
    assert.equal(toSendMessageAttributes(null), undefined)
  })

  test('returns undefined when attrs is not a plain object', () => {
    assert.equal(toSendMessageAttributes('not-an-object'), undefined)
  })

  test('returns undefined when all entries are skipped (empty object)', () => {
    assert.equal(toSendMessageAttributes({}), undefined)
  })

  test('copies valid String attribute entries for SendMessage', () => {
    const attrs = {
      TraceId: {
        DataType: 'String',
        StringValue: 'abc-123',
      },
    }

    const out = toSendMessageAttributes(attrs)

    assert.deepEqual(out, {
      TraceId: {
        DataType: 'String',
        StringValue: 'abc-123',
      },
    })
  })

  test('includes BinaryValue when present on the source attribute', () => {
    const bin = Buffer.from([0, 1, 2])
    const attrs = {
      Payload: {
        DataType: 'Binary',
        StringValue: 'ignored-for-binary',
        BinaryValue: bin,
      },
    }

    const out = toSendMessageAttributes(attrs)

    assert.deepEqual(out.Payload, {
      DataType: 'Binary',
      StringValue: 'ignored-for-binary',
      BinaryValue: bin,
    })
  })

  test('skips entries missing DataType or StringValue', () => {
    const attrs = {
      Good: { DataType: 'String', StringValue: 'ok' },
      NoDataType: { StringValue: 'x' },
      NoString: { DataType: 'String' },
      NullMeta: null,
    }

    const out = toSendMessageAttributes(attrs)

    assert.deepEqual(out, {
      Good: { DataType: 'String', StringValue: 'ok' },
    })
  })

  test('returns undefined when every entry is invalid', () => {
    const attrs = {
      Bad: { DataType: 'String' },
    }

    assert.equal(toSendMessageAttributes(attrs), undefined)
  })
})
