/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import App from '../App';
import { AuthTextField, TablePhotoPreview } from '../src/components';
import { AccountMenuScreen, BookTableScreen } from '../src/screens';
import {
  ROYAL_POINT_MAX_PER_ITEM,
  ROYAL_POINT_MIN_PER_ITEM,
  calculateOrderBill,
  calculateRoyalPointsDiscount,
  cancelReservation,
  ensureDemoReservationsForAccount,
  generateRandomPointsForItems,
  generateBookingCode,
  getTablePreBookingCharge,
} from '../src/services';
import type { DiningBookingRecord } from '../src/types';
import { formatBookingDateLabel } from '../src/utils';
import {
  DINING_TABLES,
  NON_VEG_DISHES,
  SIGNATURE_DISHES,
  SPLASH_DURATION_MS,
  VEG_DISHES,
} from '../src/constants';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from '@react-native-firebase/auth';
import {
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
} from '@react-native-firebase/firestore';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('@react-native-firebase/app', () => ({
  getApp: jest.fn(() => ({ name: '[DEFAULT]' })),
}));

jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(() => ({ app: { name: '[DEFAULT]' } })),
  onAuthStateChanged: jest.fn((_auth, callback) => {
    callback(null);
    return jest.fn();
  }),
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(() => Promise.resolve()),
  updateEmail: jest.fn(() => Promise.resolve()),
  verifyBeforeUpdateEmail: jest.fn(() => Promise.resolve()),
  sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
  signOut: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-firebase/firestore', () => {
  let autoIdSequence = 0;
  return {
    getFirestore: jest.fn(() => ({ app: { name: '[DEFAULT]' } })),
    doc: jest.fn(
      (
        dbOrCollection: { path?: string },
        collectionName?: string,
        documentId?: string,
      ) => {
        if (collectionName === undefined) {
          autoIdSequence += 1;
          const id = `auto-id-${autoIdSequence}`;
          return {
            path: `${dbOrCollection.path}/${id}`,
            id,
          };
        }
        return {
          path: `${collectionName}/${documentId}`,
          id: documentId,
        };
      },
    ),
    collection: jest.fn((_db, collectionName) => ({ path: collectionName })),
    query: jest.fn(ref => ref),
    where: jest.fn(() => ({})),
    getDoc: jest.fn(),
    getDocs: jest.fn(() => Promise.resolve({ forEach: jest.fn() })),
    onSnapshot: jest.fn(() => jest.fn()),
    runTransaction: jest.fn(),
    setDoc: jest.fn(() => Promise.resolve()),
    serverTimestamp: jest.fn(() => 'SERVER_TIMESTAMP'),
  };
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

function findTextContent(node: ReactTestRenderer.ReactTestInstance): string {
  return node.children
    .map(child => (typeof child === 'string' ? child : findTextContent(child)))
    .join('');
}

async function completeSandboxOtp(
  root: ReactTestRenderer.ReactTestInstance,
  prefix: string,
) {
  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: `${prefix}-send-otp-button` })
      .props.onPress();
  });
  const codeText = findTextContent(
    root.findByProps({ testID: `${prefix}-sandbox-code` }),
  );
  const match = codeText.match(/(\d{6})/);
  if (!match) {
    throw new Error(`Missing 6-digit sandbox OTP for ${prefix}`);
  }
  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: `${prefix}-otp-input` })
      .props.onChangeText(match[1]);
  });
  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: `${prefix}-verify-otp-button` })
      .props.onPress();
  });
  expect(root.findByProps({ testID: `${prefix}-verified-badge` })).toBeTruthy();
}

test('shows animated logo splash first, then opens Login screen when signed out', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const root = renderer.root;
  expect(findTextContent(root)).toContain('CRAFTED FOR ROYAL DINING');
  expect(onAuthStateChanged).toHaveBeenCalled();

  await ReactTestRenderer.act(() => {
    jest.advanceTimersByTime(SPLASH_DURATION_MS);
  });

  const loginText = findTextContent(root);
  expect(loginText).not.toContain('MEMBER SIGN IN');
  expect(loginText).toContain('Sign In');
  expect(loginText).toContain('Create Account');

  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}, 15000);

test('matches each dining table capacity to its supplied photo', () => {
  const cases = [
    {
      tableId: 't1',
      image: require('../src/assets/images/tables/table-2-seater.jpg'),
    },
    {
      tableId: 't4',
      image: require('../src/assets/images/tables/table-4-seater.jpg'),
    },
    {
      tableId: 't6',
      image: require('../src/assets/images/tables/table-6-seater.jpg'),
    },
    {
      tableId: 't8',
      image: require('../src/assets/images/tables/table-8-seater.jpg'),
    },
  ];

  cases.forEach(({ tableId, image }) => {
    const table = DINING_TABLES.find(item => item.id === tableId);
    if (!table) {
      throw new Error(`Missing dining table fixture ${tableId}`);
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TablePhotoPreview table={table} guestCount={table.capacity} />,
      );
    });

    expect(
      renderer.root.findByProps({ testID: 'table-photo-image' }).props.source,
    ).toEqual(image);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});

test('keeps password masked and provides an accessible reveal toggle', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <AuthTextField
        testID="password-mask-input"
        label="PASSWORD"
        value="hiddenpass"
        onChangeText={jest.fn()}
        secureTextEntry
        showPasswordToggle
      />,
    );
  });

  const input = renderer.root.findByProps({ testID: 'password-mask-input' });
  expect(input.props.secureTextEntry).toBe(true);
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Show PASSWORD' }).props
      .onPress,
  ).toEqual(expect.any(Function));

  ReactTestRenderer.act(() => renderer.unmount());
});

test('generates distinct booking codes for the same table and time on a date', () => {
  const firstCode = generateBookingCode('T6', '2026-12-12', '08:00 PM');
  const secondCode = generateBookingCode('T6', '2026-12-12', '08:00 PM');

  expect(firstCode).toMatch(/^ABQ-20261212-T6-0800PM-AUTO-ID-/);
  expect(secondCode).not.toBe(firstCode);
});

test('cancellation keeps 20% and credits the remaining paid bill as points once', async () => {
  const bookingCode = 'ABQ-CANCEL-PAID-1';
  const reservation = {
    uid: 'member-1',
    status: 'confirmed',
    paymentStatus: 'paid',
    totalAmountInr: 1000,
    pointsDiscountInr: 0,
    royalPointsRedeemed: 0,
    royalPointsEarned: 30,
  };
  const transaction = {
    get: jest.fn(async (ref: { path: string }) => ({
      exists: () => true,
      data: () =>
        ref.path === `reservations/${bookingCode}`
          ? reservation
          : { royalPoints: 500 },
    })),
    set: jest.fn(),
    update: jest.fn(),
  };
  jest.mocked(runTransaction).mockImplementationOnce(async (_db, update) =>
    update(transaction as never),
  );

  await expect(cancelReservation(bookingCode, 'member-1')).resolves.toEqual({
    cancellationFeeInr: 200,
    refundAmountInr: 800,
    refundPoints: 8000,
    pointsDelta: 7970,
  });
  expect(transaction.set).toHaveBeenCalledWith(
    { path: 'users/member-1', id: 'member-1' },
    { royalPoints: 8470 },
    { merge: true },
  );
  expect(transaction.update).toHaveBeenCalledWith(
    { path: `reservations/${bookingCode}`, id: bookingCode },
    expect.objectContaining({
      status: 'cancelled',
      cancellationFeeInr: 200,
      cancellationRefundInr: 800,
      cancellationRefundPoints: 8000,
    }),
  );

  const alreadyCancelledTransaction = {
    get: jest.fn(async () => ({
      exists: () => true,
      data: () => ({
        ...reservation,
        status: 'cancelled',
        cancellationFeeInr: 200,
        cancellationRefundInr: 800,
        cancellationRefundPoints: 8000,
      }),
    })),
    set: jest.fn(),
    update: jest.fn(),
  };
  jest.mocked(runTransaction).mockImplementationOnce(async (_db, update) =>
    update(alreadyCancelledTransaction as never),
  );
  await expect(cancelReservation(bookingCode, 'member-1')).resolves.toEqual({
    cancellationFeeInr: 200,
    refundAmountInr: 800,
    refundPoints: 8000,
    pointsDelta: 0,
  });
  expect(alreadyCancelledTransaction.set).not.toHaveBeenCalled();
  expect(alreadyCancelledTransaction.update).not.toHaveBeenCalled();
});

test('cancelling an unpaid reservation has no fee and restores redeemed points', async () => {
  const bookingCode = 'ABQ-CANCEL-UNPAID-1';
  const transaction = {
    get: jest.fn(async (ref: { path: string }) => ({
      exists: () => true,
      data: () =>
        ref.path === `reservations/${bookingCode}`
          ? {
              uid: 'member-2',
              status: 'confirmed',
              paymentStatus: 'pay-at-restaurant',
              totalAmountInr: 900,
              royalPointsRedeemed: 100,
              royalPointsEarned: 20,
            }
          : { royalPoints: 300 },
    })),
    set: jest.fn(),
    update: jest.fn(),
  };
  jest.mocked(runTransaction).mockImplementationOnce(async (_db, update) =>
    update(transaction as never),
  );

  await expect(cancelReservation(bookingCode, 'member-2')).resolves.toEqual({
    cancellationFeeInr: 0,
    refundAmountInr: 0,
    refundPoints: 100,
    pointsDelta: 80,
  });
  expect(transaction.set).toHaveBeenCalledWith(
    { path: 'users/member-2', id: 'member-2' },
    { royalPoints: 380 },
    { merge: true },
  );
  expect(transaction.update).toHaveBeenCalledWith(
    { path: `reservations/${bookingCode}`, id: bookingCode },
    expect.objectContaining({
      status: 'cancelled',
      cancellationFeeInr: 0,
      cancellationRefundPoints: 100,
    }),
  );
});

test('seeds the two sample visits only for the specified account', async () => {
  const transaction = {
    get: jest.fn(async () => ({ exists: () => false })),
    set: jest.fn(),
  };
  jest.mocked(runTransaction).mockImplementationOnce(async (_db, update) =>
    update(transaction as never),
  );

  await ensureDemoReservationsForAccount(
    'member-other',
    'someone-else@example.com',
  );
  expect(runTransaction).not.toHaveBeenCalled();

  await ensureDemoReservationsForAccount(
    'member-demo',
    ' Sample.Visits@Example.com ',
    'Sample Guest',
  );
  expect(transaction.set).toHaveBeenCalledTimes(2);
  expect(transaction.set).toHaveBeenNthCalledWith(
    1,
    {
      path: 'reservations/ABQ-20261128-T6-0700PM-6C4P9A',
      id: 'ABQ-20261128-T6-0700PM-6C4P9A',
    },
    expect.objectContaining({
      uid: 'member-demo',
      guestEmail: 'sample.visits@example.com',
      dateKey: '2026-11-28',
      tableCode: 'T6',
      status: 'done',
      isDemo: true,
      royalPointsEarned: 0,
    }),
  );
  expect(transaction.set).toHaveBeenNthCalledWith(
    2,
    {
      path: 'reservations/ABQ-20261205-T4-0800PM-2F8D1C',
      id: 'ABQ-20261205-T4-0800PM-2F8D1C',
    },
    expect.objectContaining({
      uid: 'member-demo',
      dateKey: '2026-12-05',
      tableCode: 'T4',
      status: 'done',
      isDemo: true,
    }),
  );
});

test('renames previously seeded records to normal booking references', async () => {
  const transaction = {
    get: jest.fn(async (ref: { path: string }) => ({
      exists: () => ref.path.startsWith('reservations/DEMO-'),
      data: () => ({ uid: 'member-demo', isDemo: true, status: 'done' }),
    })),
    set: jest.fn(),
    delete: jest.fn(),
  };
  jest.mocked(runTransaction).mockImplementationOnce(async (_db, update) =>
    update(transaction as never),
  );

  await ensureDemoReservationsForAccount(
    'member-demo',
    'sample.visits@example.com',
  );

  expect(transaction.set).toHaveBeenCalledTimes(2);
  expect(transaction.delete).toHaveBeenCalledTimes(2);
  expect(transaction.set.mock.calls[0][1]).toEqual(
    expect.objectContaining({
      bookingCode: 'ABQ-20261128-T6-0700PM-6C4P9A',
      orderId: 'ORD-20261128-6C4P9A',
      invoiceNumber: 'INV-20261128-6C4P9A',
    }),
  );
  expect(JSON.stringify(transaction.set.mock.calls)).not.toContain('DEMO-');
});

test('asks before cancellation and shows the fee and points refund', async () => {
  const bookingCode = 'ABQ-CANCEL-UI-1';
  const booking: DiningBookingRecord = {
    bookingCode,
    dateKey: '2026-12-12',
    dateLabel: 'Sat, Dec 12',
    timeLabel: '08:00 PM',
    guests: 2,
    table: DINING_TABLES[0],
    assignedSeats: ['S1', 'S2'],
    occasion: 'Royal Dining',
    preOrderItems: [],
    paymentMethod: 'razorpay_upi',
    paymentStatus: 'paid',
    totalAmountInr: 100,
    status: 'booked',
    createdLabel: 'Booked • Upcoming reservation',
  };
  const demoBooking: DiningBookingRecord = {
    ...booking,
    bookingCode: 'ABQ-20261205-T4-0800PM-2F8D1C',
    status: 'done',
    isDemo: true,
    createdLabel: 'Completed • Past visit',
  };
  const cancelBooking = jest.fn((_code: string) => Promise.resolve());
  let dialogButtons: Parameters<typeof Alert.alert>[2];
  const alertSpy = jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, _message, buttons) => {
      dialogButtons = buttons;
    });

  function Harness() {
    const [bookings, setBookings] = React.useState([booking, demoBooking]);
    return (
      <AccountMenuScreen
        onBack={jest.fn()}
        onOpenBookTable={jest.fn()}
        onSignOut={jest.fn()}
        onMarkBookingDone={jest.fn()}
        onCancelBooking={async code => {
          await cancelBooking(code);
          setBookings(current =>
            current.map(item =>
              item.bookingCode === code
                ? { ...item, status: 'cancelled' }
                : item,
            ),
          );
        }}
        bookings={bookings}
      />
    );
  }

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<Harness />);
  });
  const root = renderer.root;
  const demoCardText = findTextContent(
    root.findByProps({ testID: `booking-card-${demoBooking.bookingCode}` }),
  );
  expect(demoCardText).not.toContain('DEMO');
  expect(demoCardText).not.toContain('SAMPLE');
  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: `booking-card-${demoBooking.bookingCode}` })
      .props.onPress();
  });
  expect(
    root.findAllByProps({ testID: 'booking-demo-warning' }),
  ).toHaveLength(0);
  expect(
    findTextContent(root.findByProps({ testID: 'order-detail-view' })),
  ).not.toContain('DEMO');
  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'order-detail-back-button' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: `booking-card-${bookingCode}` }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: `booking-cancel-${bookingCode}` }).props.onPress();
  });

  expect(alertSpy).toHaveBeenCalledWith(
    'Cancel reservation?',
    expect.stringContaining('20% fee (₹20)'),
    expect.any(Array),
  );
  expect(alertSpy).toHaveBeenCalledWith(
    'Cancel reservation?',
    expect.stringContaining('800 reward points'),
    expect.any(Array),
  );

  const confirmButton = dialogButtons?.find(
    button => button.text === 'Cancel reservation',
  );
  expect(confirmButton).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    confirmButton?.onPress?.();
  });
  expect(cancelBooking).toHaveBeenCalledWith(bookingCode);
  expect(
    findTextContent(root.findByProps({ testID: 'order-detail-view' })),
  ).toContain('CANCELLED');

  alertSpy.mockRestore();
  await ReactTestRenderer.act(() => renderer.unmount());
});

test('blocks table selection when availability cannot be checked and retries cleanly', async () => {
  jest.setSystemTime(new Date(2026, 11, 12, 10, 0, 0));
  jest.mocked(getDocs).mockRejectedValueOnce(new Error('offline'));
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<BookTableScreen onBack={() => {}} />);
    await Promise.resolve();
  });

  const root = renderer.root;
  expect(
    root.findByProps({ testID: 'booking-availability-error' }),
  ).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    root.findByProps({ testID: 'booking-availability-retry' }).props.onPress();
    await Promise.resolve();
  });

  expect(
    root.findAllByProps({ testID: 'booking-availability-error' }),
  ).toHaveLength(0);
  expect(
    root.findByProps({ testID: 'book-view-seats-button' }).props.disabled,
  ).toBe(false);

  await ReactTestRenderer.act(async () => {
    root.findByProps({ testID: 'book-view-seats-button' }).props.onPress();
  });
  expect(root.findByProps({ testID: 'book-step-seats' })).toBeTruthy();
  await ReactTestRenderer.act(() => renderer.unmount());
});

test('registers a new member, stores profile in Firestore, and navigates to Home', async () => {
  (createUserWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
    user: {
      uid: 'uid-123',
      email: 'aarav@example.com',
      displayName: null,
    },
  });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const root = renderer.root;
  await ReactTestRenderer.act(() => {
    jest.advanceTimersByTime(SPLASH_DURATION_MS);
  });

  const goToRegister = root.findByProps({ testID: 'go-to-register-button' });
  await ReactTestRenderer.act(() => {
    goToRegister.props.onPress();
  });

  expect(findTextContent(root)).toContain('Join ABQ');

  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'register-name-input' })
      .props.onChangeText('Aarav Sharma');
    root
      .findByProps({ testID: 'register-email-input' })
      .props.onChangeText('aarav@example.com');
    root
      .findByProps({ testID: 'register-phone-input' })
      .props.onChangeText('+1 202 555 0100');
    root
      .findByProps({ testID: 'register-password-input' })
      .props.onChangeText('secret123');
    root
      .findByProps({ testID: 'register-confirm-password-input' })
      .props.onChangeText('secret123');
  });

  await completeSandboxOtp(root, 'register-email');
  await completeSandboxOtp(root, 'register-phone');

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'register-submit-button' }).props.onPress();
  });

  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
    expect.anything(),
    'aarav@example.com',
    'secret123',
  );
  expect(updateProfile).toHaveBeenCalledWith(expect.anything(), {
    displayName: 'Aarav Sharma',
  });
  expect(setDoc).toHaveBeenCalledWith(
    { path: 'users/uid-123', id: 'uid-123' },
    expect.objectContaining({
      uid: 'uid-123',
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '+1 202 555 0100',
      emailVerified: true,
      phoneVerified: true,
      role: 'member',
    }),
  );

  const homeText = findTextContent(root);
  const registerSalutation = findTextContent(
    root.findByProps({ testID: 'welcome-salutation' }),
  );
  expect(registerSalutation).toContain('Aarav');
  expect(registerSalutation).not.toContain('Aarav Sharma');
  expect(homeText).not.toContain('FIRESTORE SYNCED');
  expect(homeText).toContain('Dining Services');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'home-top-menu-button' }).props.onPress();
  });
  const accountScreenText = findTextContent(root);
  expect(accountScreenText).toContain('ACCOUNT DETAILS');
  expect(accountScreenText).toContain('Aarav Sharma');
  expect(accountScreenText).not.toContain('FIRESTORE SYNCED');
  expect(accountScreenText).not.toContain('ROYAL MEMBER');

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'account-menu-signout-button' })
      .props.onPress();
  });

  expect(signOut).toHaveBeenCalled();
  expect(findTextContent(root)).toContain('Sign In');

  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}, 15000);

test('logs in existing user, reads Firestore profile, and opens Home', async () => {
  (signInWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
    user: {
      uid: 'uid-456',
      email: 'guest@example.com',
      displayName: 'Meera Nair',
    },
  });
  (getDoc as jest.Mock).mockResolvedValueOnce({
    exists: () => true,
    data: () => ({
      uid: 'uid-456',
      fullName: 'Meera Nair',
      email: 'guest@example.com',
      phone: '+1 202 555 0102',
      role: 'member',
    }),
  });

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const root = renderer.root;
  await ReactTestRenderer.act(() => {
    jest.advanceTimersByTime(SPLASH_DURATION_MS);
  });

  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'login-email-input' })
      .props.onChangeText('Guest@Example.com');
    root
      .findByProps({ testID: 'login-password-input' })
      .props.onChangeText('password123');
  });

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'login-submit-button' }).props.onPress();
  });

  expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
    expect.anything(),
    'guest@example.com',
    'password123',
  );
  expect(setDoc).toHaveBeenCalledWith(
    { path: 'users/uid-456', id: 'uid-456' },
    expect.objectContaining({
      uid: 'uid-456',
      fullName: 'Meera Nair',
      email: 'guest@example.com',
    }),
    { merge: true },
  );

  const homeText = findTextContent(root);
  expect(
    findTextContent(root.findByProps({ testID: 'home-top-brand' })),
  ).not.toContain('ABQ Dining');
  const loginSalutation = findTextContent(
    root.findByProps({ testID: 'welcome-salutation' }),
  );
  expect(loginSalutation).toContain('Meera');
  expect(loginSalutation).not.toContain('Meera Nair');
  const topAccountPillText = findTextContent(
    root.findByProps({ testID: 'home-top-menu-button' }),
  );
  expect(topAccountPillText).toContain('MN');
  expect(topAccountPillText).not.toContain('Menu');
  expect(topAccountPillText).not.toContain('☰');
  expect(homeText).toContain("Chef's Picks & Best Sellers");
  expect(homeText).toContain('Royal Paneer Makhani');
  expect(homeText).toContain('Dining Services');
  expect(homeText).toContain('1 OPTION');
  expect(homeText).toContain('Book a Table');
  expect(homeText).not.toContain("Chef's Menu");
  expect(homeText).not.toContain('Order Express');
  expect(homeText).not.toContain('Royal Specials');
  expect(homeText).not.toContain('Crispy Paneer Tikka Angara');
  expect(root.findByProps({ testID: 'home-chefs-picks' })).toBeTruthy();

  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'welcome-explore-menu-button' })
      .props.onPress();
  });

  const menuText = findTextContent(root);
  expect(root.findByProps({ testID: 'menu-screen' })).toBeTruthy();
  expect(SIGNATURE_DISHES.length).toBeGreaterThanOrEqual(50);
  expect(SIGNATURE_DISHES[0].category).toBe('veg');
  expect(SIGNATURE_DISHES[VEG_DISHES.length - 1].category).toBe('veg');
  expect(SIGNATURE_DISHES[VEG_DISHES.length].category).toBe('non-veg');
  expect(NON_VEG_DISHES.length).toBeGreaterThan(0);

  expect(menuText).toContain('56 ITEMS');
  expect(menuText).toContain('Veg Menu');
  expect(menuText).toContain('Crispy Paneer Tikka Angara');

  expect(SIGNATURE_DISHES.every(dish => Boolean(dish.image))).toBe(true);
  expect(root.findByProps({ testID: 'menu-selected-image' }).props.source).toBeTruthy();
  expect(
    root.findByProps({ testID: 'dish-image-veg-paneer-tikka' }).props.source,
  ).toBeTruthy();

  const sectionList = root.findByProps({ testID: 'menu-section-list' });
  expect(sectionList.props.sections[0].title).toBe('Veg Menu');
  expect(sectionList.props.sections[1].title).toBe('Non-Veg Menu');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'menu-filter-nonveg' }).props.onPress();
  });

  const nonVegText = findTextContent(root);
  expect(nonVegText).toContain('Non-Veg Menu');
  expect(nonVegText).toContain('Charred Ruby Malai Kebabs');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'menu-back-button' }).props.onPress();
  });

  expect(findTextContent(root)).toContain('Dining Services');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'feature-card-reserve' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'book-table-screen' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-step-details' })).toBeTruthy();

  const customDate = new Date();
  customDate.setDate(customDate.getDate() + 2);
  const customDateKey = `${customDate.getFullYear()}-${String(
    customDate.getMonth() + 1,
  ).padStart(2, '0')}-${String(customDate.getDate()).padStart(2, '0')}`;
  const customDateId = `custom-${customDateKey}`;

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-custom-date-button' }).props.onPress();
  });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(
    yesterday.getMonth() + 1,
  ).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  expect(
    root.findByProps({ testID: `book-calendar-day-${yesterdayKey}` }).props
      .disabled,
  ).toBe(true);
  expect(
    root.findByProps({ testID: 'book-calendar-previous-month' }).props.disabled,
  ).toBe(true);
  if (customDate.getMonth() !== new Date().getMonth()) {
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'book-calendar-next-month' })
        .props.onPress();
    });
  }
  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: `book-calendar-day-${customDateKey}` })
      .props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'book-custom-date-button' })),
  ).toContain('Custom date');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-guests-quick-4' }).props.onPress();
    root.findByProps({ testID: 'book-time-slot-2000' }).props.onPress();
  });

  expect(
    findTextContent(root.findByProps({ testID: 'book-guests-count' })),
  ).toContain('4 Guests');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-view-seats-button' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'book-step-seats' })).toBeTruthy();
  expect(root.findByProps({ testID: 'dining-floor-3d' })).toBeTruthy();
  expect(root.findAllByProps({ testID: 'floor-angle-lounge' })).toHaveLength(0);
  expect(root.findAllByProps({ testID: 'floor-angle-top' })).toHaveLength(0);
  expect(root.findAllByProps({ testID: 'floor-rotate-left' })).toHaveLength(0);
  expect(root.findAllByProps({ testID: 'floor-rotate-right' })).toHaveLength(0);
  expect(root.findByProps({ testID: 'floor-table-t1' }).props.disabled).toBe(
    true,
  );
  expect(root.findByProps({ testID: 'floor-table-t4' }).props.disabled).toBe(
    true,
  );
  expect(root.findByProps({ testID: 'floor-table-t6' }).props.disabled).toBe(
    false,
  );

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'floor-table-t6' }).props.onPress();
  });

  const selectedTablePhoto = root.findByProps({
    testID: 'table-photo-preview',
  });
  expect(findTextContent(selectedTablePhoto)).toContain('Table T6 · 6 seats');
  expect(root.findByProps({ testID: 'table-photo-image' }).props.source).toBeTruthy();

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-preorder-button' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'book-step-order' })).toBeTruthy();
  expect(root.findByProps({ testID: 'preorder-menu' })).toBeTruthy();
  expect(
    findTextContent(root.findByProps({ testID: 'book-order-confirm-button' })),
  ).toContain('Confirm Table Only');

  await ReactTestRenderer.act(() => {
    const addDish = root.findByProps({
      testID: 'preorder-add-veg-paneer-tikka',
    });
    addDish.props.onPress();
    addDish.props.onPress();
  });

  expect(
    findTextContent(
      root.findByProps({ testID: 'preorder-quantity-veg-paneer-tikka' }),
    ),
  ).toBe('2');
  expect(
    findTextContent(root.findByProps({ testID: 'book-order-confirm-button' })),
  ).toContain('Confirm Table & Pre-order (2)');

  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(setDoc).mockRejectedValueOnce(new Error('offline'));
  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'book-order-confirm-button' })
      .props.onPress();
  });
  expect(root.findByProps({ testID: 'booking-error' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-step-order' })).toBeTruthy();
  consoleError.mockRestore();

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'book-order-confirm-button' })
      .props.onPress();
  });

  expect(
    findTextContent(root.findByProps({ testID: 'table-photo-preview' })),
  ).toContain('BOOKED TABLE');

  const confirmText = findTextContent(
    root.findByProps({ testID: 'book-confirmation-card' }),
  );
  const bookingCode = confirmText.match(
    /ABQ-\d{8}-T6-0800PM-AUTO-ID-\d+/,
  )?.[0];
  expect(bookingCode).toBeDefined();
  if (!bookingCode) {
    throw new Error('Booking confirmation did not include a unique booking code.');
  }
  expect(confirmText).toMatch(/ORD-ABQ\d+-/);
  expect(confirmText).toMatch(/INV-ABQ\d+-/);
  expect(confirmText).toContain('S1, S2, S3, S4');
  expect(confirmText).toContain('2 × Crispy Paneer Tikka Angara (₹290)');
  expect(confirmText).toContain('Pre-Booking Charge (6-Seater)');
  expect(confirmText).toContain('₹300');
  expect(confirmText).toContain('CGST (2.5%)');
  expect(confirmText).toContain('SGST (2.5%)');
  expect(confirmText).toContain('₹909');
  expect(confirmText).toContain('Meera Nair');
  expect(root.findByProps({ testID: 'confirmed-preorder' })).toBeTruthy();
  expect(root.findByProps({ testID: 'confirmed-points-earned' })).toBeTruthy();
  const reservationWrites = jest.mocked(setDoc).mock.calls;
  const reservationWrite = reservationWrites.find(
    ([, data]) =>
      (data as { bookingCode?: string }).bookingCode === bookingCode,
  );
  expect(reservationWrite).toBeDefined();
  if (!reservationWrite) {
    throw new Error('The confirmed reservation was not saved.');
  }
  const [reservationRef, reservationData] = reservationWrite;
  expect(reservationRef).toEqual({
    path: `reservations/${bookingCode}`,
    id: bookingCode,
  });
  expect(reservationData).toEqual(
    expect.objectContaining({
      bookingCode,
      orderId: expect.stringMatching(/^ORD-ABQ\d+-/),
      invoiceNumber: expect.stringMatching(/^INV-ABQ\d+-/),
      guests: 4,
      dateId: customDateId,
      tableId: 't6',
      assignedSeats: ['S1', 'S2', 'S3', 'S4'],
      subtotalInr: 580,
      preBookingChargeInr: 300,
      taxInr: 29,
      totalAmountInr: 909,
      preOrderItems: [
        {
          dishId: 'veg-paneer-tikka',
          name: 'Crispy Paneer Tikka Angara',
          quantity: 2,
          unitPrice: '₹290',
        },
      ],
      preOrderStatus: 'requested',
    }),
  );

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-done-home' }).props.onPress();
  });

  expect(findTextContent(root)).toContain('Dining Services');

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'home-top-menu-button' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'account-menu-screen' })).toBeTruthy();
  const accountText = findTextContent(
    root.findByProps({ testID: 'account-menu-screen' }),
  );
  expect(accountText).toContain('Meera Nair');
  expect(accountText).toContain('guest@example.com');
  expect(accountText).toContain('+1 202 555 0102');
  expect(accountText).toContain(bookingCode);
  expect(accountText).not.toContain('ABQ-T4-0745PM');
  expect(accountText).not.toContain('ABQ-T1-0130PM');
  expect(accountText).toContain('All (1)');
  expect(accountText).toContain('Booked (1)');
  expect(accountText).toContain('Done (0)');
  expect(accountText).not.toContain('PAST FAVORITES');
  expect(accountText).not.toContain('Preferences & Support');
  expect(accountText).not.toContain('Browse Royal Menu');
  expect(accountText).not.toContain('Replay Crown Intro');
  expect(accountText).toContain('contact@abq.example');
  expect(accountText).toContain('+1 202 555 0100');
  expect(root.findByProps({ testID: 'account-menu-signout-button' })).toBeTruthy();

  const { NativeModules: AppNativeModules } = require('react-native');
  AppNativeModules.ProfilePhotoModule = {
    pickProfilePhoto: jest.fn(() =>
      Promise.resolve('file:///data/user/0/com.roses/files/abq_profile_test.jpg'),
    ),
  };

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'account-edit-profile-button' }).props.onPress();
  });
  expect(root.findByProps({ testID: 'account-edit-form' })).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'account-pick-photo-button' }).props.onPress();
  });
  expect(
    root.findByProps({ testID: 'account-avatar-image' }).props.source,
  ).toEqual({ uri: 'file:///data/user/0/com.roses/files/abq_profile_test.jpg' });

  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'account-edit-email-input' })
      .props.onChangeText('meera@example.com');
    root
      .findByProps({ testID: 'account-edit-phone-input' })
      .props.onChangeText('+1 202 555 0101');
  });

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'account-edit-save-button' }).props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'account-edit-error' })),
  ).toContain('Verify your new Gmail address with OTP before saving.');

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'account-email-send-otp-button' })
      .props.onPress();
  });
  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'account-email-otp-input' })
      .props.onChangeText('000000');
  });
  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'account-email-verify-otp-button' })
      .props.onPress();
  });
  const emailOtpErr = findTextContent(
    root.findByProps({ testID: 'account-email-otp-error' }),
  );
  expect(emailOtpErr.length).toBeGreaterThan(0);

  await completeSandboxOtp(root, 'account-email');
  await completeSandboxOtp(root, 'account-phone');

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'account-edit-save-button' }).props.onPress();
  });

  expect(setDoc).toHaveBeenCalledWith(
    { path: 'users/uid-456', id: 'uid-456' },
    expect.objectContaining({
      email: 'meera@example.com',
      phone: '+1 202 555 0101',
      emailVerified: true,
      phoneVerified: true,
      photoUri: 'file:///data/user/0/com.roses/files/abq_profile_test.jpg',
    }),
    { merge: true },
  );
  const updatedAccountText = findTextContent(
    root.findByProps({ testID: 'account-section-profile' }),
  );
  expect(updatedAccountText).toContain('meera@example.com');
  expect(updatedAccountText).toContain('+1 202 555 0101');
  expect(updatedAccountText).toContain('EMAIL • VERIFIED ✓');
  expect(updatedAccountText).toContain('PHONE • VERIFIED ✓');
  expect(
    findTextContent(root.findByProps({ testID: 'account-profile-notice' })),
  ).toContain('Account details updated.');
  expect(accountText).toContain('Table No: T6');
  expect(accountText).toContain('₹909');
  expect(accountText).toContain('View Bill & Order ›');
  expect(
    root.findAllByProps({ testID: `booking-bill-${bookingCode}` }),
  ).toHaveLength(0);

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'bookings-tab-booked' }).props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'account-section-bookings' })),
  ).toContain(bookingCode);

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: `booking-card-${bookingCode}` }).props.onPress();
  });
  const t6DetailText = findTextContent(
    root.findByProps({ testID: 'order-detail-view' }),
  );
  expect(t6DetailText).toContain('2 × Crispy Paneer Tikka Angara (₹290)');
  expect(t6DetailText).toContain('CGST (2.5%)');
  expect(t6DetailText).toContain('SGST (2.5%)');
  expect(t6DetailText).toContain('₹909');
  expect(
    findTextContent(
      root.findByProps({ testID: `booking-bill-${bookingCode}` }),
    ),
  ).toContain('2 × Crispy Paneer Tikka Angara (₹290)');

  const { NativeModules } = require('react-native');
  NativeModules.RazorpayCheckout = {
    openCheckout: jest.fn(() =>
      Promise.resolve({
        razorpay_payment_id: 'pay_upi_test_123',
        razorpay_order_id: 'order_test_123',
        razorpay_signature: 'sig_test_123',
      }),
    ),
  };

  const { RAZORPAY_CONFIG } = require('../src/constants');
  const originalKeyId = RAZORPAY_CONFIG.keyId;
  expect(originalKeyId).toMatch(/^rzp_/);
  (RAZORPAY_CONFIG as { keyId: string }).keyId = '';

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: `booking-pay-online-${bookingCode}` })
      .props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'booking-payment-error' })),
  ).toContain('Razorpay API key is not configured');

  (RAZORPAY_CONFIG as { keyId: string }).keyId = originalKeyId;

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: `booking-pay-online-${bookingCode}` })
      .props.onPress();
  });

  expect(NativeModules.RazorpayCheckout.openCheckout).toHaveBeenCalledWith(
    expect.objectContaining({
      key: originalKeyId,
      amount: 90900,
      currency: 'INR',
      method: expect.objectContaining({ upi: true }),
    }),
  );
  const paidT6BillText = findTextContent(
    root.findByProps({ testID: `booking-bill-${bookingCode}` }),
  );
  expect(paidT6BillText).toContain('Pre-Booking Charge (6-Seater)');
  expect(paidT6BillText).toContain('₹909');
  expect(paidT6BillText).toContain('PAID ONLINE • pay_upi_test_123');
  expect(paidT6BillText).toContain('order_test_123');
  expect(paidT6BillText).toContain('Razorpay / UPI');
  expect(paidT6BillText).toContain('Paid via Razorpay UPI');

  await ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: `booking-mark-done-${bookingCode}` })
      .props.onPress();
    root.findByProps({ testID: 'order-detail-back-button' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'bookings-tab-done' }).props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'account-section-bookings' })),
  ).toContain(bookingCode);

  await ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'account-menu-back-button' }).props.onPress();
  });
  expect(findTextContent(root)).toContain('Dining Services');
  expect(
    root.findByProps({ testID: 'home-top-avatar-image' }).props.source,
  ).toEqual({ uri: 'file:///data/user/0/com.roses/files/abq_profile_test.jpg' });

  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}, 15000);

test('updates dining slots by real time and party-size hold policy (1h for 1-2P, 3h for 3-4P, 4h for 5-8P)', () => {
  jest.setSystemTime(new Date(2026, 11, 11, 15, 0, 0));

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<BookTableScreen onBack={jest.fn()} />);
  });
  const root = renderer.root;

  expect(
    findTextContent(root.findByProps({ testID: 'book-live-clock' })),
  ).toContain('03:00 PM');
  expect(
    findTextContent(root.findByProps({ testID: 'book-slot-tier-badge' })),
  ).toContain('1 HR HOLD');
  expect(root.findAllByProps({ testID: 'book-time-slot-1200' })).toHaveLength(
    0,
  );
  expect(root.findAllByProps({ testID: 'book-time-slot-1300' })).toHaveLength(
    0,
  );
  expect(root.findAllByProps({ testID: 'book-time-slot-1500' })).toHaveLength(
    0,
  );
  expect(root.findByProps({ testID: 'book-time-slot-1600' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-1700' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-2200' })).toBeTruthy();

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-date-tomorrow' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'book-time-slot-1200' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-1300' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-1400' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-2200' })).toBeTruthy();

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-guests-quick-4' }).props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'book-slot-tier-badge' })),
  ).toContain('3 HR HOLD');
  expect(root.findByProps({ testID: 'book-time-slot-1400' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-1700' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-2000' })).toBeTruthy();

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-guests-quick-6' }).props.onPress();
  });
  expect(
    findTextContent(root.findByProps({ testID: 'book-slot-tier-badge' })),
  ).toContain('4 HR HOLD');
  expect(root.findByProps({ testID: 'book-time-slot-1400' })).toBeTruthy();
  expect(root.findByProps({ testID: 'book-time-slot-1800' })).toBeTruthy();

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-date-today' }).props.onPress();
  });
  expect(root.findAllByProps({ testID: 'book-time-slot-1200' })).toHaveLength(
    0,
  );
  expect(root.findByProps({ testID: 'book-time-slot-1600' })).toBeTruthy();

  jest.setSystemTime(new Date(2026, 11, 11, 22, 0, 0));
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-date-today' }).props.onPress();
  });
  expect(root.findByProps({ testID: 'book-dinner-closed-notice' })).toBeTruthy();

  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});

test('prevents overlapping customer bookings using seater hold durations (1h 1-2P, 3h 3-4P, 4h 5-8P)', async () => {
  jest.setSystemTime(new Date(2026, 11, 11, 10, 0, 0));
  const todayKey = '2026-12-11';
  const activeCustomerABookings = [
    {
      bookingCode: 'ABQ-T4-0200PM',
      dateKey: todayKey,
      dateLabel: 'Today',
      timeLabel: '02:00 PM',
      startMinutes: 14 * 60,
      durationMinutes: 180,
      endMinutes: 17 * 60,
      guests: 4,
      table: DINING_TABLES[3], // T4 (4-seater -> 3 hr hold: 2 PM - 5 PM)
      assignedSeats: ['S1', 'S2', 'S3', 'S4'],
      occasion: 'Royal Dining',
      preOrderItems: [],
      status: 'booked' as const,
      createdLabel: 'Booked',
    },
    {
      bookingCode: 'ABQ-T2-0200PM',
      dateKey: todayKey,
      dateLabel: 'Today',
      timeLabel: '02:00 PM',
      startMinutes: 14 * 60,
      durationMinutes: 60,
      endMinutes: 15 * 60,
      guests: 2,
      table: DINING_TABLES[1], // T2 (2-seater -> 1 hr hold: 2 PM - 3 PM)
      assignedSeats: ['S1', 'S2'],
      occasion: 'Royal Dining',
      preOrderItems: [],
      status: 'booked' as const,
      createdLabel: 'Booked',
    },
    {
      bookingCode: 'ABQ-T6-0200PM',
      dateKey: todayKey,
      dateLabel: 'Today',
      timeLabel: '02:00 PM',
      startMinutes: 14 * 60,
      durationMinutes: 240,
      endMinutes: 18 * 60,
      guests: 6,
      table: DINING_TABLES[5], // T6 (6-seater -> 4 hr hold: 2 PM - 6 PM)
      assignedSeats: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'],
      occasion: 'Family Feast',
      preOrderItems: [],
      status: 'booked' as const,
      createdLabel: 'Booked',
    },
  ];

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <BookTableScreen
        onBack={jest.fn()}
        activeBookings={activeCustomerABookings}
      />,
    );
    await Promise.resolve();
  });
  const root = renderer.root;

  const isTableDisabledAt = (slotId: string, tableId: string) => {
    ReactTestRenderer.act(() => {
      root.findByProps({ testID: `book-time-${slotId}` }).props.onPress();
    });
    ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'book-view-seats-button' }).props.onPress();
    });
    const disabled = root.findByProps({
      testID: `floor-table-${tableId}`,
    }).props.disabled;
    ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'book-back-button' }).props.onPress();
    });
    return disabled;
  };

  // 1-2P (T2 booked 2-3 PM -> blocked at 2 PM, open at 1 PM and 3 PM)
  expect(isTableDisabledAt('slot-1300', 't2')).toBe(false);
  expect(isTableDisabledAt('slot-1400', 't2')).toBe(true);
  expect(isTableDisabledAt('slot-1500', 't2')).toBe(false);

  // 3-4P (T4 booked 2-5 PM -> blocked 2 PM, 3 PM, 4 PM; open at 5 PM)
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-guests-quick-4' }).props.onPress();
  });
  expect(isTableDisabledAt('slot-1400', 't4')).toBe(true);
  expect(isTableDisabledAt('slot-1500', 't4')).toBe(true);
  expect(isTableDisabledAt('slot-1600', 't4')).toBe(true);
  expect(isTableDisabledAt('slot-1700', 't4')).toBe(false);

  // 5-8P (T6 booked 2-6 PM -> blocked 2 PM, 3 PM, 4 PM, 5 PM; open at 6 PM)
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-guests-quick-6' }).props.onPress();
  });
  expect(isTableDisabledAt('slot-1400', 't6')).toBe(true);
  expect(isTableDisabledAt('slot-1500', 't6')).toBe(true);
  expect(isTableDisabledAt('slot-1600', 't6')).toBe(true);
  expect(isTableDisabledAt('slot-1700', 't6')).toBe(true);
  expect(isTableDisabledAt('slot-1800', 't6')).toBe(false);

  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});

test('allows editing a booking within ±3 hrs and +1 day extension while preventing conflicts', async () => {
  jest.setSystemTime(new Date(2026, 11, 11, 10, 0, 0));

  const initialBookings: DiningBookingRecord[] = [
    {
      bookingCode: 'ABQ-T4-0500PM',
      orderId: 'ORD-T4-5001',
      invoiceNumber: 'INV-ABQ-2026-5001',
      dateKey: '2026-12-11',
      dateLabel: 'Today',
      timeLabel: '05:00 PM',
      startMinutes: 17 * 60,
      durationMinutes: 180,
      endMinutes: 20 * 60,
      originalDateKey: '2026-12-11',
      originalTimeLabel: '05:00 PM',
      originalStartMinutes: 17 * 60,
      guests: 4,
      table: DINING_TABLES[3], // T4 (4-seater -> 3 hr hold)
      assignedSeats: ['S1', 'S2', 'S3', 'S4'],
      occasion: 'Royal Dining',
      preOrderItems: [],
      status: 'booked' as const,
      createdLabel: 'Booked',
    },
    {
      bookingCode: 'ABQ-T4-0600PM-OTHER',
      dateKey: '2026-12-12',
      dateLabel: 'Tomorrow',
      timeLabel: '06:00 PM',
      startMinutes: 18 * 60,
      durationMinutes: 180,
      endMinutes: 21 * 60,
      guests: 4,
      table: DINING_TABLES[3], // Other customer holds T4 tomorrow 6-9 PM
      assignedSeats: ['S1', 'S2', 'S3', 'S4'],
      occasion: 'Royal Dining',
      preOrderItems: [],
      status: 'booked' as const,
      createdLabel: 'Booked',
    },
  ];

  const onBookingRescheduled = jest.fn((_schedule: unknown) =>
    Promise.resolve(),
  );

  function Harness() {
    const [bookings, setBookings] = React.useState(initialBookings);
    return (
      <AccountMenuScreen
        onBack={jest.fn()}
        onOpenBookTable={jest.fn()}
        onSignOut={jest.fn()}
        onMarkBookingDone={jest.fn()}
        onCancelBooking={jest.fn(() => Promise.resolve())}
        onBookingRescheduled={async schedule => {
          await onBookingRescheduled(schedule);
          setBookings(prev =>
            prev.map(entry =>
              entry.bookingCode === schedule.bookingCode
                ? {
                    ...entry,
                    dateKey: schedule.dateKey,
                    dateLabel: schedule.dateLabel,
                    timeLabel: schedule.timeLabel,
                    startMinutes: schedule.startMinutes,
                    durationMinutes: schedule.durationMinutes,
                    endMinutes: schedule.endMinutes,
                    originalDateKey: schedule.originalDateKey,
                    originalTimeLabel: schedule.originalTimeLabel,
                    originalStartMinutes: schedule.originalStartMinutes,
                  }
                : entry,
            ),
          );
        }}
        bookings={bookings}
      />
    );
  }

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<Harness />);
  });
  const root = renderer.root;

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'booking-card-ABQ-T4-0500PM' }).props.onPress();
  });

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'booking-edit-button-ABQ-T4-0500PM' })
      .props.onPress();
  });

  expect(root.findByProps({ testID: 'booking-edit-panel' })).toBeTruthy();

  // Only original day (2026-12-11) and +1 day extension (2026-12-12) allowed; not +2 days
  expect(
    root.findByProps({ testID: 'edit-booking-date-2026-12-11' }),
  ).toBeTruthy();
  expect(
    root.findByProps({ testID: 'edit-booking-date-2026-12-12' }),
  ).toBeTruthy();
  expect(
    root.findAllByProps({ testID: 'edit-booking-date-2026-12-13' }),
  ).toHaveLength(0);

  // Only ±3 hrs around 5:00 PM (2:00 PM - 8:00 PM) allowed; 1:00 PM & 9:00 PM excluded
  expect(
    root.findAllByProps({ testID: 'edit-booking-slot-slot-1300' }),
  ).toHaveLength(0);
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1400' }),
  ).toBeTruthy();
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1700' }),
  ).toBeTruthy();
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-2000' }),
  ).toBeTruthy();
  expect(
    root.findAllByProps({ testID: 'edit-booking-slot-slot-2100' }),
  ).toHaveLength(0);

  // Switch to +1 day extension (Tomorrow 2026-12-12)
  ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'edit-booking-date-2026-12-12' })
      .props.onPress();
  });

  // Another customer has T4 at 6:00 PM (6-9 PM hold), so 4 PM, 5 PM, 6 PM, 7 PM, 8 PM are occupied; 2 PM & 3 PM remain open
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1400' }).props.disabled,
  ).toBe(false);
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1500' }).props.disabled,
  ).toBe(false);
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1600' }).props.disabled,
  ).toBe(true);
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-1800' }).props.disabled,
  ).toBe(true);

  ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'edit-booking-slot-slot-1400' })
      .props.onPress();
  });

  await ReactTestRenderer.act(async () => {
    await root.findByProps({ testID: 'edit-booking-save' }).props.onPress();
  });

  expect(onBookingRescheduled).toHaveBeenCalledWith({
    bookingCode: 'ABQ-T4-0500PM',
    dateKey: '2026-12-12',
    dateLabel: 'Sat, Dec 12, 2026',
    timeSlotId: 'slot-1400',
    timeLabel: '02:00 PM',
    startMinutes: 14 * 60,
    durationMinutes: 180,
    endMinutes: 17 * 60,
    originalDateKey: '2026-12-11',
    originalTimeLabel: '05:00 PM',
    originalStartMinutes: 17 * 60,
  });

  const detailText = findTextContent(
    root.findByProps({ testID: 'order-detail-view' }),
  );
  expect(detailText).toContain('Tomorrow, Sat, Dec 12, 2026');
  expect(detailText).toContain('02:00 PM');
  expect(
    formatBookingDateLabel(
      {
        dateKey: '2026-12-12',
        dateLabel: 'Tomorrow',
        status: 'done',
      },
      new Date(2026, 11, 11, 10, 0, 0),
    ),
  ).toBe('Sat, Dec 12, 2026');
  expect(detailText).toContain('02:00 PM – 05:00 PM');
  expect(detailText).toContain('Pre-Booking Charge (4-Seater)');
  expect(detailText).toContain('₹200');
  expect(getTablePreBookingCharge(2)).toBe(100);
  expect(getTablePreBookingCharge(4)).toBe(200);
  expect(getTablePreBookingCharge(6)).toBe(300);
  expect(getTablePreBookingCharge(8)).toBe(400);

  // Re-opening Edit stays anchored to original 2026-12-11 & 5:00 PM (no +1 day chaining or >3 hr drift)
  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'booking-edit-button-ABQ-T4-0500PM' })
      .props.onPress();
  });
  expect(
    root.findAllByProps({ testID: 'edit-booking-date-2026-12-13' }),
  ).toHaveLength(0);
  expect(
    root.findAllByProps({ testID: 'edit-booking-slot-slot-1200' }),
  ).toHaveLength(0);
  expect(
    root.findByProps({ testID: 'edit-booking-slot-slot-2000' }),
  ).toBeTruthy();

  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});

test('applies Royal Points discount (1 pt = ₹0.1) and awards random Royal Points per purchased food item', async () => {
  jest.setSystemTime(new Date(2026, 11, 11, 10, 0, 0));

  expect(calculateRoyalPointsDiscount(1)).toBe(0.1);
  expect(calculateRoyalPointsDiscount(10)).toBe(1);
  expect(calculateRoyalPointsDiscount(500)).toBe(50);

  const sampleItems = [
    {
      dishId: 'veg-paneer-tikka',
      name: 'Crispy Paneer Tikka Angara',
      quantity: 2,
      unitPrice: '₹290',
    },
    {
      dishId: 'veg-mango-kesar-shake',
      name: 'Alphonso Mango Kesar Milkshake',
      quantity: 1,
      unitPrice: '₹210',
    },
  ];
  const deterministicMin = generateRandomPointsForItems(sampleItems, () => 0);
  expect(deterministicMin.totalPoints).toBe(3 * ROYAL_POINT_MIN_PER_ITEM);
  const deterministicMax = generateRandomPointsForItems(
    sampleItems,
    () => 0.9999,
  );
  expect(deterministicMax.totalPoints).toBe(3 * ROYAL_POINT_MAX_PER_ITEM);

  const billWithDiscount = calculateOrderBill(sampleItems, 4, 500);
  // Subtotal: 580 + 210 = 790, GST 5% = 40, 4-Seater = 200 -> Gross = 1030; 500 Pts = ₹50 off -> 980
  expect(billWithDiscount.grossTotal).toBe(1030);
  expect(billWithDiscount.pointsDiscount).toBe(50);
  expect(billWithDiscount.total).toBe(980);

  const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.5); // midpoint -> 15 pts/unit
  const onBookingConfirmed = jest.fn();

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <BookTableScreen
        onBack={jest.fn()}
        royalPoints={500}
        onBookingConfirmed={onBookingConfirmed}
      />,
    );
    await Promise.resolve();
  });
  const root = renderer.root;

  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-view-seats-button' }).props.onPress();
  });
  // Select T1 (2-seater -> ₹100 pre-booking charge) and choose Custom occasion
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'floor-table-t1' }).props.onPress();
  });
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-occasion-custom' }).props.onPress();
  });
  ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'book-custom-occasion-input' })
      .props.onChangeText('Graduation Dinner');
  });
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'book-preorder-button' }).props.onPress();
  });
  ReactTestRenderer.act(() => {
    root
      .findByProps({ testID: 'preorder-add-veg-paneer-tikka' })
      .props.onPress();
  });

  // Apply 500 Royal Points (₹50 discount): ₹290 + ₹15 GST + ₹100 (2-seater) = ₹405 gross -> ₹355 net
  expect(root.findByProps({ testID: 'royal-points-discount-card' })).toBeTruthy();
  ReactTestRenderer.act(() => {
    root.findByProps({ testID: 'royal-points-toggle' }).props.onPress();
  });

  expect(
    findTextContent(root.findByProps({ testID: 'order-payment-section' })),
  ).toContain('Total ₹355');

  await ReactTestRenderer.act(async () => {
    await root
      .findByProps({ testID: 'book-order-confirm-button' })
      .props.onPress();
  });

  const confirmText = findTextContent(
    root.findByProps({ testID: 'book-confirmation-card' }),
  );
  expect(confirmText).toContain('Graduation Dinner');
  expect(confirmText).toContain('Royal Points Discount (500 Pts @ ₹0.1)');
  expect(confirmText).toContain('-₹50');
  expect(confirmText).toContain('₹355');
  expect(confirmText).toContain('+15 Royal Points Earned');
  expect(onBookingConfirmed).toHaveBeenCalledWith(
    expect.objectContaining({
      occasion: 'Graduation Dinner',
      royalPointsRedeemed: 500,
      pointsDiscountInr: 50,
      royalPointsEarned: 15,
      totalAmountInr: 355,
    }),
  );

  randomSpy.mockRestore();
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});

test('syncs new bookings immediately between separate App instances (phone and mirror)', async () => {
  jest.setSystemTime(new Date(2026, 11, 11, 10, 0, 0));
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, cb) => {
    (cb as (u: unknown) => void)({
      uid: 'sync-user-1',
      email: 'sync@example.com',
      displayName: 'Aarav',
    });
    return jest.fn();
  });
  jest.mocked(getDoc).mockResolvedValue({
    exists: () => true,
    data: () => ({
      fullName: 'Aarav Rao',
      email: 'sync@example.com',
      phone: '',
      royalPoints: 500,
      role: 'member',
    }),
  } as never);

  let phoneApp!: ReactTestRenderer.ReactTestRenderer;
  let mirrorApp!: ReactTestRenderer.ReactTestRenderer;

  await ReactTestRenderer.act(async () => {
    phoneApp = ReactTestRenderer.create(<App />);
    mirrorApp = ReactTestRenderer.create(<App />);
  });

  await ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(SPLASH_DURATION_MS + 50);
  });

  // Navigate Phone App to BookTable and confirm T1 (12:00 PM on Tomorrow)
  await ReactTestRenderer.act(async () => {
    phoneApp.root
      .findByProps({ testID: 'feature-card-reserve' })
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    phoneApp.root.findByProps({ testID: 'book-date-tomorrow' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    phoneApp.root
      .findByProps({ testID: 'book-view-seats-button' })
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    phoneApp.root.findByProps({ testID: 'floor-table-t1' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await phoneApp.root
      .findByProps({ testID: 'book-confirm-button' })
      .props.onPress();
  });

  // Mirror App immediately reflects the booked reservation inside Account Bookings
  await ReactTestRenderer.act(async () => {
    mirrorApp.root
      .findByProps({ testID: 'home-top-menu-button' })
      .props.onPress();
  });

  const mirrorAccountText = findTextContent(
    mirrorApp.root.findByProps({ testID: 'account-section-bookings' }),
  );
  expect(mirrorAccountText).toMatch(/ABQ-\d{8}-T1-1200PM-AUTO-ID-/);
  expect(mirrorAccountText).toContain('Booked (1)');

  await ReactTestRenderer.act(async () => {
    phoneApp.unmount();
    mirrorApp.unmount();
  });
});
