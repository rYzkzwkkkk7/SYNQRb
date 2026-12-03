import test from 'node:test'
import assert from 'node:assert/strict'
import { pointsForCompletedBooking, loyaltyBalance, canRedeemPoints, isOfferActive } from './business-loyalty.js'

test('calculates whole bonus points from a completed service price',()=>{
  assert.equal(pointsForCompletedBooking(1250,1),12)
  assert.equal(pointsForCompletedBooking(1250,2),25)
  assert.equal(pointsForCompletedBooking(0,1),0)
  assert.equal(pointsForCompletedBooking(-100,1),0)
  assert.equal(pointsForCompletedBooking(100,'bad'),0)
})

test('calculates a client balance from signed ledger entries',()=>{
  const rows=[{client_id:'a',amount_points:20},{client_id:'b',amount_points:99},{client_id:'a',amount_points:-5}]
  assert.equal(loyaltyBalance(rows,'a'),15)
  assert.equal(loyaltyBalance(rows,'b'),99)
  assert.equal(loyaltyBalance(rows,'missing'),0)
})

test('prevents zero, fractional, and over-balance redemption',()=>{
  assert.equal(canRedeemPoints(20,20),true)
  assert.equal(canRedeemPoints(20,21),false)
  assert.equal(canRedeemPoints(20,0),false)
  assert.equal(canRedeemPoints(20,1.5),false)
})

test('only active offers within their inclusive date range are shown',()=>{
  const offer={status:'active',starts_on:'2026-12-01',ends_on:'2026-12-10'}
  assert.equal(isOfferActive(offer,'2026-12-01'),true)
  assert.equal(isOfferActive(offer,'2026-12-10'),true)
  assert.equal(isOfferActive(offer,'2026-12-11'),false)
  assert.equal(isOfferActive({...offer,status:'paused'},'2026-12-05'),false)
})
