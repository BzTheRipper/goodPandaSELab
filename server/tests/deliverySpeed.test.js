import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Hub, MenuItem, Order, Restaurant } from '../src/models/index.js';
import { SEED_CREDENTIALS, seedDatabase } from '../src/seed/seedData.js';

let mongo;
const app = createApp();
const api = () => request(app);
const tokens = {};
const as = (key) => ({ Authorization: `Bearer ${tokens[key]}` });

/** Restaurant id plus one available dish, as the checkout would send them. */
async function cartFor(name) {
  const restaurant = await Restaurant.findOne({ name });
  const dish = await MenuItem.findOne({ restaurant: restaurant._id, isAvailable: true });
  return { restaurantId: String(restaurant._id), items: [{ menuItemId: String(dish._id), quantity: 1 }] };
}

const hubId = async () => String((await Hub.findOne().sort({ name: 1 }))._id);

async function order(extra = {}) {
  const body = { ...(await cartFor('Panda Biryani House')), hubId: await hubId(), ...extra };
  return api().post('/api/orders').set(as('customer')).send(body);
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri('delivery-speed'));
  await seedDatabase();
  for (const [key, c] of Object.entries(SEED_CREDENTIALS)) {
    const res = await api().post('/api/auth/login').send({ email: c.email, password: c.password });
    tokens[key] = res.body.token;
  }
}, 120000);

afterAll(async () => {
  await disconnectDb();
  if (mongo) await mongo.stop();
});

describe('delivery speed', () => {
  it('defaults to Standard with no extra charge', async () => {
    const res = await order();
    expect(res.status).toBe(201);
    expect(res.body.deliverySpeed).toBe('STANDARD');
    expect(res.body.speedFee).toBe(0);
    expect(res.body.total).toBe(res.body.subtotal + res.body.deliveryFee);
  });

  it('adds the Priority and Lightning fees to the total, priced by the server', async () => {
    const priority = await order({ deliverySpeed: 'PRIORITY', speedFee: 0 }); // client price is ignored
    expect(priority.status).toBe(201);
    expect(priority.body.speedFee).toBe(30);
    expect(priority.body.total).toBe(priority.body.subtotal + priority.body.deliveryFee + 30);

    const lightning = await order({ deliverySpeed: 'LIGHTNING' });
    expect(lightning.body.speedFee).toBe(60);
    expect(lightning.body.total).toBe(lightning.body.subtotal + lightning.body.deliveryFee + 60);
    // The restaurant's payout is still based on the food only.
    expect(lightning.body.payoutAmount ?? 0).toBeLessThanOrEqual(lightning.body.subtotal);
  });

  it('refuses unknown speeds and faster speeds on scheduled orders', async () => {
    expect((await order({ deliverySpeed: 'TELEPORT' })).status).toBe(400);

    const later = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const fast = await order({ deliverySpeed: 'PRIORITY', scheduledFor: later });
    expect(fast.status).toBe(400);
    expect(fast.body.error.code).toBe('INVALID_SPEED');
    expect((await order({ scheduledFor: later })).status).toBe(201);
  });

  it('charges the speed fee on every order of a multi-restaurant checkout', async () => {
    const res = await api()
      .post('/api/orders/group')
      .set(as('customer'))
      .send({
        hubId: await hubId(),
        deliverySpeed: 'PRIORITY',
        groups: [await cartFor('Panda Biryani House'), await cartFor('Green Leaf Cafe')],
      });
    expect(res.status).toBe(201);
    const saved = await Order.find({ checkoutGroup: { $ne: null } });
    expect(saved).toHaveLength(2);
    for (const o of saved) {
      expect(o.deliverySpeed).toBe('PRIORITY');
      expect(o.speedFee).toBe(30);
      expect(o.total).toBe(o.subtotal + o.deliveryFee + 30);
    }
  });

  it('reads orders saved before this feature as Standard', async () => {
    const created = await order();
    await Order.collection.updateOne({ _id: new Order({ _id: created.body._id })._id }, { $unset: { deliverySpeed: '', speedFee: '' } });
    const old = await api().get(`/api/orders/${created.body._id}`).set(as('customer'));
    expect(old.body.deliverySpeed).toBe('STANDARD');
    expect(old.body.speedFee).toBe(0);
  });

  it('lets only the admin change the fees, and checkout can read them', async () => {
    const initial = await api().get('/api/settings/public');
    expect(initial.body.priorityFee).toBe(30);
    expect(initial.body.lightningFee).toBe(60);

    expect((await api().put('/api/admin/settings').set(as('customer')).send({ priorityFee: 1 })).status).toBe(403);
    expect((await api().put('/api/admin/settings').set(as('admin')).send({ priorityFee: -5 })).status).toBe(400);

    const changed = await api().put('/api/admin/settings').set(as('admin')).send({ priorityFee: 45 });
    expect(changed.status).toBe(200);
    expect(changed.body.priorityFee).toBe(45);
    expect(changed.body.lightningFee).toBe(60);
    expect((await order({ deliverySpeed: 'PRIORITY' })).body.speedFee).toBe(45);
  });
});
