import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, DeviceEventEmitter } from 'react-native';
import type { User } from '@react-native-firebase/auth';
import {
  AccountMenuScreen,
  BookTableScreen,
  HomeScreen,
  LoginScreen,
  MenuScreen,
  RegisterScreen,
  SplashScreen,
} from '../screens';
import {
  INITIAL_ROYAL_POINTS,
  DEMO_BOOKINGS_ACCOUNT_EMAIL,
  cancelReservation,
  ensureDemoReservationsForAccount,
  fetchUserProfile,
  fetchUserReservations,
  logoutUser,
  markReservationDone,
  subscribeToAuthState,
  subscribeToUserReservations,
  updateReservationPayment,
  updateReservationSchedule,
  updateUserRoyalPoints,
} from '../services';
import type {
  DiningBookingRecord,
  RootRouteName,
  TableBookingConfirmation,
  UserProfile,
} from '../types';

const BOOKINGS_SYNC_EVENT = 'abq:bookings-sync';
const PROFILE_SYNC_EVENT = 'abq:profile-sync';
let navigatorInstanceSeq = 0;

function mergeReservationLists(
  remoteRecords: readonly DiningBookingRecord[],
  localRecords: readonly DiningBookingRecord[],
): DiningBookingRecord[] {
  const byCode = new Map<string, DiningBookingRecord>();
  for (const rec of remoteRecords) {
    byCode.set(rec.bookingCode, rec);
  }
  for (const rec of localRecords) {
    byCode.set(rec.bookingCode, rec);
  }
  return Array.from(byCode.values());
}

function buildFallbackProfile(user: User): UserProfile {
  return {
    uid: user.uid,
    fullName:
      user.displayName?.trim() || user.email?.split('@')[0] || 'Member',
    email: user.email ?? '',
    phone: '',
    royalPoints: INITIAL_ROYAL_POINTS,
    role: 'member',
  };
}

/**
 * Root application navigator.
 * Starts on the 3-second animated ABQ crown splash screen, then routes to
 * Home (when signed in) or Login / Register (when signed out), with dedicated Menu view.
 */
export function AppNavigator() {
  const [currentRoute, setCurrentRoute] = useState<RootRouteName>('Splash');
  const [splashDone, setSplashDone] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [bookings, setBookings] = useState<DiningBookingRecord[]>([]);
  const [demoBookingsError, setDemoBookingsError] = useState<string | null>(
    null,
  );
  const bookingsRef = useRef<DiningBookingRecord[]>([]);
  const userProfileRef = useRef<UserProfile | null>(null);
  const instanceIdRef = useRef<number>(++navigatorInstanceSeq);
  const bookingsOwnerUidRef = useRef<string | null>(null);
  const lastBackPressRef = useRef(0);

  const commitBookings = useCallback(
    (next: DiningBookingRecord[], broadcast: boolean) => {
      bookingsRef.current = next;
      setBookings(next);
      const uid = bookingsOwnerUidRef.current;
      if (broadcast && uid) {
        DeviceEventEmitter.emit(BOOKINGS_SYNC_EVENT, {
          sourceId: instanceIdRef.current,
          uid,
          bookings: next,
        });
      }
    },
    [],
  );

  const commitProfile = useCallback(
    (next: UserProfile | null, broadcast: boolean) => {
      userProfileRef.current = next;
      setUserProfile(next);
      if (broadcast && next?.uid) {
        DeviceEventEmitter.emit(PROFILE_SYNC_EVENT, {
          sourceId: instanceIdRef.current,
          profile: next,
        });
      }
    },
    [],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (
        currentRoute === 'Menu' ||
        currentRoute === 'BookTable' ||
        currentRoute === 'AccountMenu'
      ) {
        setCurrentRoute('Home');
        return true;
      }

      if (currentRoute === 'Register') {
        setCurrentRoute('Login');
        return true;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 1500) {
        return false;
      }
      lastBackPressRef.current = now;
      return true;
    });

    return () => sub.remove();
  }, [currentRoute]);

  useEffect(() => {
    let isMounted = true;

    const unsubscribe = subscribeToAuthState(user => {
      if (!isMounted) {
        return;
      }

      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setDemoBookingsError(null);
        commitProfile(null, false);
        if (bookingsOwnerUidRef.current !== null) {
          bookingsOwnerUidRef.current = null;
          if (bookingsRef.current.length > 0) {
            commitBookings([], false);
          }
        }
        return;
      }

      const isDemoAccount =
        user.email?.trim().toLowerCase() === DEMO_BOOKINGS_ACCOUNT_EMAIL;

      if (bookingsOwnerUidRef.current !== user.uid) {
        bookingsOwnerUidRef.current = user.uid;
        setDemoBookingsError(null);
        if (bookingsRef.current.length > 0) {
          commitBookings([], false);
        }
        fetchUserReservations(user.uid)
          .then(records => {
            if (!isMounted || bookingsOwnerUidRef.current !== user.uid) {
              return;
            }
            if (records.length === 0 && bookingsRef.current.length === 0) {
              return;
            }
            commitBookings(
              mergeReservationLists(records, bookingsRef.current),
              false,
            );
          })
          .catch(error => {
            if (isMounted && isDemoAccount) {
              setDemoBookingsError(
                error instanceof Error
                  ? `Sample bookings could not be loaded: ${error.message}`
                  : 'Sample bookings could not be loaded. Please try again later.',
              );
            }
          });
      }

      fetchUserProfile(user.uid)
        .then(profile => {
          if (!isMounted) {
            return;
          }
          const prev = userProfileRef.current;
          const next = profile
            ? profile
            : prev && prev.uid === user.uid
            ? prev
            : buildFallbackProfile(user);
          commitProfile(next, false);
        })
        .catch(() => {
          if (!isMounted) {
            return;
          }
          const prev = userProfileRef.current;
          commitProfile(
            prev && prev.uid === user.uid ? prev : buildFallbackProfile(user),
            false,
          );
        });
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [commitBookings, commitProfile]);

  useEffect(() => {
    if (
      !authUser?.email ||
      authUser.email.trim().toLowerCase() !== DEMO_BOOKINGS_ACCOUNT_EMAIL
    ) {
      return;
    }

    let isMounted = true;
    setDemoBookingsError(null);
    ensureDemoReservationsForAccount(
      authUser.uid,
      authUser.email,
      authUser.displayName ?? undefined,
    )
      .then(() => fetchUserReservations(authUser.uid))
      .then(records => {
        if (!isMounted || bookingsOwnerUidRef.current !== authUser.uid) {
          return;
        }
        commitBookings(
          mergeReservationLists(records, bookingsRef.current),
          false,
        );
      })
      .catch(error => {
        if (isMounted) {
          setDemoBookingsError(
            error instanceof Error
              ? `Sample bookings could not be loaded: ${error.message}`
              : 'Sample bookings could not be loaded. Please try again later.',
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [authUser, commitBookings]);

  const activeUid = userProfile?.uid || authUser?.uid || null;

  useEffect(() => {
    if (!activeUid) {
      return;
    }
    let isMounted = true;

    const syncFromRemote = () => {
      fetchUserReservations(activeUid)
        .then(records => {
          if (!isMounted || bookingsOwnerUidRef.current !== activeUid) {
            return;
          }
          if (records.length === 0 && bookingsRef.current.length === 0) {
            return;
          }
          commitBookings(
            mergeReservationLists(records, bookingsRef.current),
            false,
          );
        })
        .catch(() => {});
    };

    const unsubFirestore = subscribeToUserReservations(activeUid, records => {
      if (!isMounted || bookingsOwnerUidRef.current !== activeUid) {
        return;
      }
      if (records.length === 0 && bookingsRef.current.length === 0) {
        return;
      }
      commitBookings(
        mergeReservationLists(records, bookingsRef.current),
        false,
      );
    });

    const bookingsSub = DeviceEventEmitter.addListener(
      BOOKINGS_SYNC_EVENT,
      (payload?: {
        sourceId?: number;
        uid?: string;
        bookings?: DiningBookingRecord[];
      }) => {
        if (
          payload &&
          payload.sourceId !== instanceIdRef.current &&
          payload.uid === activeUid &&
          Array.isArray(payload.bookings)
        ) {
          bookingsRef.current = payload.bookings;
          setBookings(payload.bookings);
        }
      },
    );

    const profileSub = DeviceEventEmitter.addListener(
      PROFILE_SYNC_EVENT,
      (payload?: { sourceId?: number; profile?: UserProfile }) => {
        if (
          payload &&
          payload.sourceId !== instanceIdRef.current &&
          payload.profile?.uid === activeUid
        ) {
          userProfileRef.current = payload.profile;
          setUserProfile(payload.profile);
        }
      },
    );

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        syncFromRemote();
      }
    });

    if (
      currentRoute === 'AccountMenu' ||
      currentRoute === 'BookTable' ||
      currentRoute === 'Home'
    ) {
      syncFromRemote();
    }

    return () => {
      isMounted = false;
      unsubFirestore();
      bookingsSub.remove();
      profileSub.remove();
      appStateSub.remove();
    };
  }, [activeUid, commitBookings, currentRoute]);

  useEffect(() => {
    if (!splashDone || !authReady) {
      return;
    }

    if (authUser) {
      setCurrentRoute(prev =>
        prev === 'Menu' || prev === 'BookTable' || prev === 'AccountMenu'
          ? prev
          : 'Home',
      );
    } else {
      setCurrentRoute(prev => (prev === 'Register' ? 'Register' : 'Login'));
    }
  }, [authReady, authUser, splashDone]);

  const handleSplashComplete = useCallback(() => {
    setSplashDone(true);
    if (authReady) {
      setCurrentRoute(authUser ? 'Home' : 'Login');
    }
  }, [authReady, authUser]);

  const handleReplayIntro = useCallback(() => {
    setSplashDone(false);
    setCurrentRoute('Splash');
  }, []);

  const handleAuthSuccess = useCallback(
    (profile: UserProfile) => {
      commitProfile(profile, false);
      if (bookingsOwnerUidRef.current !== profile.uid) {
        bookingsOwnerUidRef.current = profile.uid;
        commitBookings([], false);
        fetchUserReservations(profile.uid)
          .then(records => {
            if (
              records.length === 0 ||
              bookingsOwnerUidRef.current !== profile.uid
            ) {
              return;
            }
            commitBookings(
              mergeReservationLists(records, bookingsRef.current),
              false,
            );
          })
          .catch(() => {});
      }
      setCurrentRoute('Home');
    },
    [commitBookings, commitProfile],
  );

  const handleSignOut = useCallback(async () => {
    await logoutUser();
    bookingsOwnerUidRef.current = null;
    commitBookings([], false);
    commitProfile(null, false);
    setCurrentRoute('Login');
  }, [commitBookings, commitProfile]);

  const applyRoyalPointsDelta = useCallback(
    (deltaPoints: number) => {
      if (!deltaPoints) {
        return;
      }
      const prev = userProfileRef.current;
      if (!prev) {
        return;
      }
      const current =
        typeof prev.royalPoints === 'number'
          ? prev.royalPoints
          : INITIAL_ROYAL_POINTS;
      const nextPoints = Math.max(0, current + Math.trunc(deltaPoints));
      updateUserRoyalPoints(prev.uid, nextPoints).catch(() => {});
      commitProfile({ ...prev, royalPoints: nextPoints }, true);
    },
    [commitProfile],
  );

  const handleBookingConfirmed = useCallback(
    (confirmation: TableBookingConfirmation) => {
      commitBookings(
        [
          {
            ...confirmation,
            status: 'booked',
            createdLabel: 'Booked • Upcoming reservation',
          },
          ...bookingsRef.current.filter(
            item => item.bookingCode !== confirmation.bookingCode,
          ),
        ],
        true,
      );
      const delta =
        (confirmation.royalPointsEarned ?? 0) -
        (confirmation.royalPointsRedeemed ?? 0);
      applyRoyalPointsDelta(delta);
    },
    [applyRoyalPointsDelta, commitBookings],
  );

  const handleMarkBookingDone = useCallback(
    (bookingCode: string) => {
      commitBookings(
        bookingsRef.current.map(entry =>
          entry.bookingCode === bookingCode
            ? {
                ...entry,
                status: 'done',
                createdLabel: 'Completed • Visit finished',
              }
            : entry,
        ),
        true,
      );
      markReservationDone(bookingCode).catch(() => {});
    },
    [commitBookings],
  );

  const handleCancelBooking = useCallback(
    async (bookingCode: string) => {
      const uid = authUser?.uid;
      if (!uid) {
        throw new Error('Sign in before cancelling a reservation.');
      }
      const booking = bookingsRef.current.find(
        entry => entry.bookingCode === bookingCode,
      );
      if (!booking || booking.status !== 'booked') {
        throw new Error('This reservation is no longer active.');
      }

      const cancellation = await cancelReservation(bookingCode, uid);
      const profile = userProfileRef.current;
      if (profile && cancellation.pointsDelta !== 0) {
        const currentPoints =
          typeof profile.royalPoints === 'number'
            ? profile.royalPoints
            : INITIAL_ROYAL_POINTS;
        commitProfile(
          {
            ...profile,
            royalPoints: Math.max(
              0,
              currentPoints + cancellation.pointsDelta,
            ),
          },
          true,
        );
      }
      commitBookings(
        bookingsRef.current.map(entry =>
          entry.bookingCode === bookingCode
            ? {
                ...entry,
                status: 'cancelled',
                createdLabel: 'Cancelled reservation',
              }
            : entry,
        ),
        true,
      );
    },
    [authUser?.uid, commitBookings, commitProfile],
  );

  const handleBookingPaid = useCallback(
    (
      bookingCode: string,
      paymentId: string,
      orderId?: string,
      invoiceNumber?: string,
      paidAtLabel?: string,
      discountUpdate?: {
        royalPointsRedeemed: number;
        pointsDiscountInr: number;
        totalAmountInr: number;
      },
    ) => {
      commitBookings(
        bookingsRef.current.map(entry =>
          entry.bookingCode === bookingCode
            ? {
                ...entry,
                paymentMethod: 'razorpay_upi',
                paymentStatus: 'paid',
                paymentId,
                orderId: orderId || entry.orderId,
                invoiceNumber: invoiceNumber || entry.invoiceNumber,
                paidAtLabel: paidAtLabel || entry.paidAtLabel,
                ...(discountUpdate
                  ? {
                      royalPointsRedeemed:
                        (entry.royalPointsRedeemed ?? 0) +
                        discountUpdate.royalPointsRedeemed,
                      pointsDiscountInr:
                        (entry.pointsDiscountInr ?? 0) +
                        discountUpdate.pointsDiscountInr,
                      totalAmountInr: discountUpdate.totalAmountInr,
                    }
                  : {}),
              }
            : entry,
        ),
        true,
      );
      if (discountUpdate?.royalPointsRedeemed) {
        applyRoyalPointsDelta(-discountUpdate.royalPointsRedeemed);
      }
      updateReservationPayment(
        bookingCode,
        paymentId,
        'paid',
        'razorpay_upi',
        orderId,
        invoiceNumber,
        paidAtLabel,
        discountUpdate,
      ).catch(() => {});
    },
    [applyRoyalPointsDelta, commitBookings],
  );

  const handleBookingRescheduled = useCallback(
    async (schedule: {
      bookingCode: string;
      dateKey: string;
      dateLabel: string;
      timeSlotId: string;
      timeLabel: string;
      startMinutes: number;
      durationMinutes: number;
      endMinutes: number;
      originalDateKey: string;
      originalTimeLabel: string;
      originalStartMinutes: number;
    }) => {
      await updateReservationSchedule(schedule);
      commitBookings(
        bookingsRef.current.map(entry =>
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
                createdLabel: `Rescheduled • ${schedule.dateLabel} at ${schedule.timeLabel}`,
              }
            : entry,
        ),
        true,
      );
    },
    [commitBookings],
  );

  const handleProfileUpdated = useCallback(
    (updatedProfile: UserProfile) => {
      commitProfile(updatedProfile, true);
    },
    [commitProfile],
  );

  const effectiveProfile =
    userProfile ?? (authUser ? buildFallbackProfile(authUser) : null);

  const activeBookedCount = bookings.filter(
    item => item.status === 'booked',
  ).length;

  const activeRoyalPoints =
    typeof effectiveProfile?.royalPoints === 'number'
      ? effectiveProfile.royalPoints
      : INITIAL_ROYAL_POINTS;

  switch (currentRoute) {
    case 'Splash':
      return <SplashScreen onFinish={handleSplashComplete} />;
    case 'Register':
      return (
        <RegisterScreen
          onRegisterSuccess={handleAuthSuccess}
          onNavigateToLogin={() => setCurrentRoute('Login')}
        />
      );
    case 'Login':
      return (
        <LoginScreen
          onLoginSuccess={handleAuthSuccess}
          onNavigateToRegister={() => setCurrentRoute('Register')}
        />
      );
    case 'AccountMenu':
      return (
        <AccountMenuScreen
          onBack={() => setCurrentRoute('Home')}
          onOpenBookTable={() => setCurrentRoute('BookTable')}
          onSignOut={handleSignOut}
          onMarkBookingDone={handleMarkBookingDone}
          onCancelBooking={handleCancelBooking}
          onBookingPaid={handleBookingPaid}
          onBookingRescheduled={handleBookingRescheduled}
          onProfileUpdated={handleProfileUpdated}
          royalPoints={activeRoyalPoints}
          userProfile={effectiveProfile}
          userEmail={effectiveProfile?.email || authUser?.email || null}
          bookings={bookings}
          demoBookingsError={demoBookingsError}
        />
      );
    case 'BookTable':
      return (
        <BookTableScreen
          onBack={() => setCurrentRoute('Home')}
          onOpenMenu={() => setCurrentRoute('Menu')}
          onBookingConfirmed={handleBookingConfirmed}
          activeBookings={bookings}
          royalPoints={activeRoyalPoints}
          userProfile={effectiveProfile}
          userEmail={effectiveProfile?.email || authUser?.email || null}
        />
      );
    case 'Menu':
      return <MenuScreen onBack={() => setCurrentRoute('Home')} />;
    case 'Home':
    default:
      return (
        <HomeScreen
          onReplayIntro={handleReplayIntro}
          onOpenMenu={() => setCurrentRoute('Menu')}
          onOpenBookTable={() => setCurrentRoute('BookTable')}
          onOpenAccountMenu={() => setCurrentRoute('AccountMenu')}
          bookedCount={activeBookedCount}
          userProfile={effectiveProfile}
          userEmail={effectiveProfile?.email || authUser?.email || null}
        />
      );
  }
}
