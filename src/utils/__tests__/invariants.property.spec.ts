/**
 * Property-based tests：用 fast-check 隨機產生大量輸入，檢查計算的不變式
 * 失敗時 fast-check 會自動縮小成最小反例並印出 seed，可用 { seed, path } 重現
 */
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { rebalanceAllocate, type AssetInput } from '../rebalance'
import { realizedProfit, currentLots, type Trade } from '../portfolioMetrics'

const CENT = 0.006 // leftoverCash 四捨五入到分，再加一點浮點餘量

// 價格 1.00–1000.00：最高/最低比 1000，greedy 逐股補不會撞到 10000 次的安全閥
const price = fc.integer({ min: 100, max: 100_000 }).map((c) => c / 100)
const asset: fc.Arbitrary<AssetInput> = fc.record({
  symbol: fc.constant('X'),
  target: fc.integer({ min: 0, max: 100 }),
  shares: fc.integer({ min: 0, max: 500 }),
  currentPrice: price,
})
const portfolio = fc.array(asset, { minLength: 1, maxLength: 5 }).map((as) => {
  const assets = as.map((a, i) => ({ ...a, symbol: `S${i}` }))
  return { assets, totalValue: assets.reduce((s, a) => s + a.shares * a.currentPrice, 0) }
})
const amount = fc.integer({ min: 0, max: 10_000_000 }).map((c) => c / 100)

describe('rebalanceAllocate 不變式', () => {
  it('股數為非負整數，且賣出不超過持有', () => {
    fc.assert(fc.property(portfolio, amount, fc.constantFrom('deposit', 'withdraw') as fc.Arbitrary<'deposit' | 'withdraw'>, fc.boolean(),
      ({ assets, totalValue }, amt, action, allowSell) => {
        const r = rebalanceAllocate({ action, amount: amt, totalValue, assets, allowSell })
        for (const a of r.assets) {
          expect(Number.isInteger(a.sharesToBuy) && a.sharesToBuy >= 0).toBe(true)
          expect(Number.isInteger(a.sharesToSell) && a.sharesToSell >= 0).toBe(true)
          expect(a.sharesToSell).toBeLessThanOrEqual(a.originalShares)
        }
      }))
  })

  it('現金守恆：剩餘現金 = 存提金額 + 賣出 − 買入', () => {
    fc.assert(fc.property(portfolio, amount, fc.constantFrom('deposit', 'withdraw') as fc.Arbitrary<'deposit' | 'withdraw'>, fc.boolean(),
      ({ assets, totalValue }, amt, action, allowSell) => {
        const r = rebalanceAllocate({ action, amount: amt, totalValue, assets, allowSell })
        const delta = action === 'withdraw' ? -amt : amt
        const flow = r.assets.reduce((s, a) => s + (a.sharesToSell - a.sharesToBuy) * a.currentPrice, 0)
        expect(Math.abs(r.leftoverCash - (delta + flow))).toBeLessThan(CENT)
      }))
  })

  it('存入：不會花超過手上的現金', () => {
    fc.assert(fc.property(portfolio, amount, fc.boolean(), ({ assets, totalValue }, amt, allowSell) => {
      const r = rebalanceAllocate({ action: 'deposit', amount: amt, totalValue, assets, allowSell })
      expect(r.leftoverCash).toBeGreaterThan(-CENT)
    }))
  })

  it('存入且只買不賣：不會出現賣出', () => {
    fc.assert(fc.property(portfolio, amount, ({ assets, totalValue }, amt) => {
      const r = rebalanceAllocate({ action: 'deposit', amount: amt, totalValue, assets, allowSell: false })
      expect(r.assets.every((a) => a.sharesToSell === 0)).toBe(true)
    }))
  })

  it('存入：剩餘現金連一股低配資產都買不起（零頭有花掉）', () => {
    fc.assert(fc.property(portfolio.filter((p) => p.totalValue > 0), amount, fc.boolean(),
      ({ assets, totalValue }, amt, allowSell) => {
        const r = rebalanceAllocate({ action: 'deposit', amount: amt, totalValue, assets, allowSell })
        const under = r.assets.filter((a) => a.currentValue < a.targetValue * (1 - 0.0025))
        for (const a of under) expect(a.currentPrice).toBeGreaterThan(r.leftoverCash - CENT)
      }))
  })
})

// 交易序列：每步隨機買或賣某檔，賣出股數夾在持有量內，股數用整數避免捨入干擾
type Op = { symbol: 'A' | 'B'; buy: boolean; shares: number; price: number; fee: number }
const op: fc.Arbitrary<Op> = fc.record({
  symbol: fc.constantFrom('A', 'B') as fc.Arbitrary<'A' | 'B'>,
  buy: fc.boolean(),
  shares: fc.integer({ min: 1, max: 100 }),
  price,
  fee: fc.integer({ min: 0, max: 1000 }).map((c) => c / 100),
})

function toTrades(ops: Op[], closeOut: boolean): { trades: Trade[]; held: Record<string, number> } {
  const held: Record<string, number> = { A: 0, B: 0 }
  const legs: Op[] = []
  for (const o of ops) {
    const shares = o.buy ? o.shares : Math.min(o.shares, held[o.symbol])
    if (shares === 0) continue
    held[o.symbol] += o.buy ? shares : -shares
    legs.push({ ...o, shares })
  }
  if (closeOut) {
    for (const s of ['A', 'B'] as const) {
      if (held[s] > 0) legs.push({ symbol: s, buy: false, shares: held[s], price: 50, fee: 1 })
      held[s] = 0
    }
  }
  const trades = legs.map((o, i) => ({
    id: i,
    symbol: o.symbol,
    transactionType: o.buy ? 'buy' : 'sell',
    shares: o.shares,
    price: o.price,
    fee: o.fee,
    currency: 'USD',
    date: new Date(Date.UTC(2020, 0, 1 + i)),
  }))
  return { trades, held }
}

describe('realizedProfit / currentLots 不變式', () => {
  it('全部賣光時：已實現損益 = 總賣出收入 − 總買入成本（含手續費）', () => {
    fc.assert(fc.property(fc.array(op, { maxLength: 30 }), (ops) => {
      const { trades } = toTrades(ops, true)
      const expected = trades.reduce((s, t) =>
        s + (t.transactionType === 'buy' ? -(t.price * t.shares + t.fee) : t.price * t.shares - t.fee), 0)
      expect(realizedProfit(trades, (x) => x)).toBeCloseTo(expected, 6)
    }))
  })

  it('交易輸入順序不影響結果（會依日期排序）', () => {
    fc.assert(fc.property(fc.array(op, { maxLength: 30 }), (ops) => {
      const { trades } = toTrades(ops, false)
      expect(realizedProfit([...trades].reverse(), (x) => x)).toBeCloseTo(realizedProfit(trades, (x) => x), 6)
    }))
  })

  it('currentLots 這輪的淨股數 = 目前持股；持股為 0 時回傳空陣列', () => {
    fc.assert(fc.property(fc.array(op, { maxLength: 30 }), (ops) => {
      const { trades, held } = toTrades(ops, false)
      for (const s of ['A', 'B']) {
        const lots = currentLots(trades, s)
        const net = lots.reduce((n, t) => n + (t.transactionType === 'sell' ? -t.shares : t.shares), 0)
        expect(net).toBe(held[s])
        if (held[s] === 0) expect(lots).toEqual([])
      }
    }))
  })
})
