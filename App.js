import React, { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, useColorScheme, View } from "react-native";
import { File as ExpoFile } from "expo-file-system";
import { localDateKey } from "./src/data.js";
import { getMemberStatus } from "./src/formatters.js";
import AddMemberModal from "./src/components/AddMemberModal.jsx";
import AppHeader from "./src/components/AppHeader.jsx";
import BottomTabBar from "./src/components/BottomTabBar.jsx";
import CashPaymentModal from "./src/components/CashPaymentModal.jsx";
import CheckinModal from "./src/components/CheckinModal.jsx";
import LoginScreen from "./src/components/LoginScreen.jsx";
import PlanEditorModal from "./src/components/PlanEditorModal.jsx";
import Toast from "./src/components/Toast.jsx";
import AnnouncementsScreen from "./src/screens/AnnouncementsScreen.jsx";
import AttendanceScreen from "./src/screens/AttendanceScreen.jsx";
import DashboardScreen from "./src/screens/DashboardScreen.jsx";
import MembersScreen from "./src/screens/MembersScreen.jsx";
import PaymentsScreen from "./src/screens/PaymentsScreen.jsx";
import PlansScreen from "./src/screens/PlansScreen.jsx";
import MemberScannerScreen from "./src/screens/MemberScannerScreen.jsx";
import MemberCommunityScreen from "./src/member/MemberCommunityScreen.jsx";
import MemberHomeScreen from "./src/member/MemberHomeScreen.jsx";
import MemberPaymentsScreen from "./src/member/MemberPaymentsScreen.jsx";
import MemberProfileScreen from "./src/member/MemberProfileScreen.jsx";
import MemberWellnessScreen from "./src/member/MemberWellnessScreen.jsx";
import {
  ApiSessionContext,
  apiRequest,
  toClientAttendance,
  toClientMember,
  toClientPayment,
  toPlanPayload,
} from "./src/api.js";
import { addNotificationResponseListener, registerForPushNotificationsAsync } from "./src/pushNotifications";
import { palettes, ThemeContext } from "./src/theme.js";

export default function App() {
  const systemScheme = useColorScheme();
  const [themeOverride, setThemeOverride] = useState(null);
  const isDark = themeOverride === null ? systemScheme === "dark" : themeOverride;
  const colors = palettes[isDark ? "dark" : "light"];
  const [screen, setScreen] = useState("dashboard");
  const [accessToken, setAccessToken] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [members, setMembers] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payments, setPayments] = useState([]);
  const [membershipPlans, setMembershipPlans] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [memberProfile, setMemberProfile] = useState(null);
  const [memberVisits, setMemberVisits] = useState([]);
  const [memberPayments, setMemberPayments] = useState([]);
  const [memberNotifications, setMemberNotifications] = useState([]);
  const [memberPlans, setMemberPlans] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [addMemberVisible, setAddMemberVisible] = useState(false);
  const [checkinVisible, setCheckinVisible] = useState(false);
  const [cashPaymentVisible, setCashPaymentVisible] = useState(false);
  const [planEditorVisible, setPlanEditorVisible] = useState(false);
  const [editingPlanName, setEditingPlanName] = useState(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const pushTokenRef = useRef(null);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (!accessToken || !userRole) return undefined;
    let active = true;
    const registerPushToken = async () => {
      const token = await registerForPushNotificationsAsync();
      if (!active || !token) return;
      const endpoint = userRole === "member" ? "/api/member/push-token" : "/api/admin/push-token";
      await apiRequest(endpoint, accessToken, { method: "POST", body: { token } });
      if (active) pushTokenRef.current = token;
    };
    void registerPushToken().catch((error) => {
      console.error("Could not enable push notifications:", error.message);
    });
    return () => { active = false; };
  }, [accessToken, userRole]);

  useEffect(() => {
    const subscription = addNotificationResponseListener(() => {
      setLoadAttempt((current) => current + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!accessToken) return undefined;
    let active = true;
    setDataLoading(true);
    setDataError("");

    const request = userRole === "member"
      ? Promise.all([
        apiRequest("/api/member/me", accessToken),
        apiRequest("/api/member/plans", accessToken),
        apiRequest("/api/member/attendance", accessToken),
        apiRequest("/api/member/payments", accessToken),
        apiRequest("/api/member/notifications", accessToken),
      ]).then(([profile, plans, visits, paymentRows, notifications]) => {
        if (!active) return;
        setMemberProfile(toClientMember(profile));
        setMemberPlans(plans);
        setMemberVisits(visits);
        setMemberPayments(paymentRows);
        setMemberNotifications(notifications);
      })
      : Promise.all([
        apiRequest("/api/members", accessToken),
        apiRequest("/api/plans", accessToken),
        apiRequest("/api/attendance", accessToken),
        apiRequest("/api/payments", accessToken),
        apiRequest("/api/admin/announcements", accessToken),
        apiRequest("/api/admin/notifications", accessToken),
      ]).then(([memberRows, planRows, visitRows, paymentRows, announcementRows, notificationRows]) => {
        if (!active) return;
        setMembers(memberRows.map(toClientMember));
        setMembershipPlans(planRows);
        setAttendance(visitRows.map(toClientAttendance));
        setPayments(paymentRows.map(toClientPayment));
        setAnnouncements(announcementRows);
        setAdminNotifications(notificationRows);
      });

    request.catch((error) => {
      if (!active) return;
      if (error.status === 401) {
        setAccessToken(null);
        return;
      }
      setDataError(error instanceof Error ? error.message : "Could not load gym data.");
    }).finally(() => {
      if (active) setDataLoading(false);
    });

    return () => { active = false; };
  }, [accessToken, loadAttempt, userRole]);

  useEffect(() => {
    if (userRole !== "member" || !accessToken) return undefined;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setLoadAttempt((current) => current + 1);
    });
    return () => subscription.remove();
  }, [accessToken, userRole]);

  useEffect(() => {
    if (!["admin", "trainer"].includes(userRole) || !accessToken) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        setAdminNotifications(await apiRequest("/api/admin/notifications", accessToken));
      } catch (error) {
        if (active) handleApiError(error);
      }
    };
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 30000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [accessToken, userRole]);

  function showToast(message) {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }

  async function signIn(credentials) {
    const result = await apiRequest("/api/auth/login", null, { method: "POST", body: credentials });
    if (!["admin", "trainer", "member"].includes(result.user?.role)) {
      throw new Error("This account does not have a supported app role.");
    }
    setDataLoading(true);
    setDataError("");
    setUserRole(result.user.role);
    setScreen(result.user.role === "member" ? "home" : "dashboard");
    setAccessToken(result.token);
  }

  function signOut() {
    const token = pushTokenRef.current;
    if (accessToken && userRole && token) {
      const endpoint = userRole === "member" ? "/api/member/push-token" : "/api/admin/push-token";
      void apiRequest(endpoint, accessToken, { method: "DELETE", body: { token } }).catch((error) => {
        console.error("Could not unregister the push notification token:", error.message);
      });
    }
    pushTokenRef.current = null;
    setAccessToken(null);
    setUserRole(null);
    setMembers([]);
    setAttendance([]);
    setPayments([]);
    setMembershipPlans([]);
    setAnnouncements([]);
    setAdminNotifications([]);
    setMemberProfile(null);
    setMemberVisits([]);
    setMemberPayments([]);
    setMemberNotifications([]);
    setMemberPlans([]);
    setDataLoading(false);
    setDataError("");
    setScreen("dashboard");
  }

  function handleApiError(error) {
    if (error.status === 401) {
      signOut();
      return;
    }
    showToast(error instanceof Error ? error.message : "The backend request failed.");
  }

  async function addMember(member) {
    const formData = new FormData();
    const memberDetails = { ...member };
    delete memberDetails.id;
    delete memberDetails.joined;
    delete memberDetails.expires;
    const passportPhotoUri = memberDetails.passportPhotoUri;
    const aadhaarPhotoUri = memberDetails.aadhaarPhotoUri;
    delete memberDetails.passportPhotoUri;
    delete memberDetails.aadhaarPhotoUri;

    try {
      formData.append("member", JSON.stringify(memberDetails));
      if (passportPhotoUri) {
        const { part, filename } = await imageUploadFile(passportPhotoUri, "passport");
        if (Platform.OS === "web") formData.append("passportPhoto", part, filename);
        else formData.append("passportPhoto", part);
      }
      if (aadhaarPhotoUri) {
        const { part, filename } = await imageUploadFile(aadhaarPhotoUri, "aadhaar");
        if (Platform.OS === "web") formData.append("aadhaarPhoto", part, filename);
        else formData.append("aadhaarPhoto", part);
      }
      const saved = toClientMember(await apiRequest("/api/members", accessToken, { method: "POST", body: formData }));
      setMembers((current) => [saved, ...current]);
      setAddMemberVisible(false);
      setScreen("members");
      showToast(`${saved.name} was added.`);
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  function openCheckin() {
    if (!members.some((member) => !["Expired", "Suspended"].includes(getMemberStatus(member)))) {
      showToast("There are no active members to check in.");
      return;
    }
    setCheckinVisible(true);
  }

  function openPlanEditor(plan = null) {
    setEditingPlanName(plan?.name || null);
    setPlanEditorVisible(true);
  }

  function closePlanEditor() {
    setPlanEditorVisible(false);
    setEditingPlanName(null);
  }

  async function savePlan(plan) {
    try {
      const path = editingPlanName
        ? `/api/plans/${encodeURIComponent(editingPlanName)}`
        : "/api/plans";
      const savedPlan = await apiRequest(path, accessToken, {
        method: editingPlanName ? "PATCH" : "POST",
        body: toPlanPayload(plan),
      });
      setMembershipPlans((current) => editingPlanName
        ? current.map((item) => item.name === editingPlanName ? savedPlan : item)
        : [...current, savedPlan]);
      showToast(editingPlanName ? `${savedPlan.name} was updated for future memberships.` : `${savedPlan.name} was added.`);
      closePlanEditor();
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function removePlan(planName) {
    try {
      await apiRequest(`/api/plans/${encodeURIComponent(planName)}`, accessToken, { method: "DELETE" });
      setMembershipPlans((current) => current.filter((item) => item.name !== planName));
      showToast(`${planName} was removed. Existing memberships remain unchanged.`);
    } catch (error) {
      handleApiError(error);
    }
  }

  async function recordCheckin(member) {
    if (["Expired", "Suspended"].includes(getMemberStatus(member))) {
      showToast(`${member.name} is not eligible for check-in.`);
      return false;
    }
    const today = localDateKey(new Date());
    if (attendance.some((entry) => entry.memberId === member.id && entry.date === today)) {
      showToast(`${member.name} has already checked in today.`);
      return false;
    }
    try {
      const visit = await apiRequest("/api/attendance/check-in", accessToken, {
        method: "POST",
        body: { memberId: member.id },
      });
      setAttendance((current) => [toClientAttendance(visit), ...current]);
      setCheckinVisible(false);
      showToast(`${member.name} checked in.`);
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function recordCheckout(entry) {
    try {
      const updatedVisit = await apiRequest(`/api/attendance/${entry.id}/check-out`, accessToken, { method: "PATCH" });
      const normalized = toClientAttendance(updatedVisit);
      setAttendance((current) => current.map((item) => item.id === normalized.id ? normalized : item));
      const member = members.find((item) => item.id === entry.memberId);
      showToast(`${member?.name || "Member"} checked out at ${normalized.checkoutTime}.`);
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function suspendMember(memberId) {
    const member = members.find((item) => item.id === memberId);
    if (!member || ["Expired", "Suspended"].includes(getMemberStatus(member))) {
      showToast("This membership cannot be suspended.");
      return;
    }
    try {
      const updated = toClientMember(await apiRequest(`/api/members/${memberId}/suspend`, accessToken, { method: "PATCH" }));
      setMembers((current) => current.map((item) => item.id === memberId ? updated : item));
      showToast(`${member.name}'s membership was suspended.`);
    } catch (error) {
      handleApiError(error);
    }
  }

  async function restoreMember(memberId) {
    const member = members.find((item) => item.id === memberId);
    if (!member?.suspendedAt) {
      showToast("This membership is not suspended.");
      return;
    }
    try {
      const updated = toClientMember(await apiRequest(`/api/members/${memberId}/restore`, accessToken, { method: "PATCH" }));
      setMembers((current) => current.map((item) => item.id === memberId ? updated : item));
      showToast(member.expires > new Date()
        ? `${member.name}'s membership was restored.`
        : `${member.name}'s membership was restored, but its expiry date has passed.`);
    } catch (error) {
      handleApiError(error);
    }
  }

  async function setMemberRole(memberId, role) {
    try {
      const updated = toClientMember(await apiRequest(`/api/members/${memberId}/role`, accessToken, {
        method: "PATCH",
        body: { role },
      }));
      setMembers((current) => current.map((member) => member.id === memberId ? updated : member));
      showToast(`${updated.name}'s role is now ${role}.`);
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function deleteMember(memberId) {
    try {
      await apiRequest(`/api/members/${memberId}`, accessToken, { method: "DELETE" });
      setMembers((current) => current.filter((member) => member.id !== memberId));
      showToast("Member access was removed; payment and attendance history was retained.");
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function setMemberPassword(memberId, password) {
    try {
      await apiRequest(`/api/members/${memberId}/password`, accessToken, {
        method: "PATCH",
        body: { password },
      });
      showToast("Account password updated.");
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function recordCashPayment({ memberId, plan }) {
    const member = members.find((item) => item.id === memberId);
    if (!member) {
      showToast("Choose a valid member before recording cash.");
      return;
    }
    try {
      const payment = await apiRequest("/api/payments/cash", accessToken, {
        method: "POST",
        body: { memberId, planName: plan.name },
      });
      setPayments((current) => [toClientPayment(payment), ...current]);
      setCashPaymentVisible(false);
      showToast(`${member.name}'s cash payment is awaiting admin verification.`);
    } catch (error) {
      handleApiError(error);
    }
  }

  async function verifyCashPayment(payment) {
    if (payment.method !== "Cash" || payment.status !== "Pending verification") {
      showToast("This cash payment is no longer awaiting verification.");
      return;
    }
    try {
      const result = await apiRequest(`/api/payments/${payment.id}/verify`, accessToken, { method: "POST" });
      setPayments((current) => current.map((item) => item.id === result.id ? toClientPayment(result) : item));
      if (result.member) {
        const updatedMember = toClientMember(result.member);
        setMembers((current) => current.map((item) => item.id === updatedMember.id ? updatedMember : item));
      }
      const member = members.find((item) => item.id === payment.memberId);
      showToast(`${member?.name || "Member"}'s payment was verified and membership updated.`);
    } catch (error) {
      handleApiError(error);
    }
  }

  async function publishAnnouncement(announcement) {
    try {
      const saved = await apiRequest("/api/admin/announcements", accessToken, {
        method: "POST",
        body: announcement,
      });
      setAnnouncements((current) => [saved, ...current]);
      showToast("Announcement published to the member inbox.");
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function refreshMemberPayments() {
    try {
      setMemberPayments(await apiRequest("/api/member/payments", accessToken));
    } catch (error) {
      handleApiError(error);
    }
  }

  async function startMemberPayment(plan) {
    try {
      const order = await apiRequest("/api/member/payments/orders", accessToken, {
        method: "POST",
        body: { planName: plan.name },
      });
      await Linking.openURL(order.checkoutUrl);
      showToast("Secure payment checkout opened. Your history will update after confirmation.");
      return true;
    } catch (error) {
      handleApiError(error);
      return false;
    }
  }

  async function markNotificationRead(notificationId) {
    try {
      const result = await apiRequest(`/api/member/notifications/${notificationId}/read`, accessToken, { method: "PATCH" });
      setMemberNotifications((current) => current.map((item) => item.id === result.id ? { ...item, readAt: result.readAt } : item));
    } catch (error) {
      handleApiError(error);
    }
  }

  async function markAdminNotificationRead(notificationId) {
    try {
      const result = await apiRequest(`/api/admin/notifications/${notificationId}/read`, accessToken, { method: "PATCH" });
      setAdminNotifications((current) => current.map((item) => item.id === result.id ? { ...item, readAt: result.readAt } : item));
    } catch (error) {
      handleApiError(error);
    }
  }

  function renderScreen() {
    if (userRole === "member") {
      switch (screen) {
        case "payments":
          return <MemberPaymentsScreen plans={memberPlans} payments={memberPayments} onPay={startMemberPayment} onRefresh={refreshMemberPayments} />;
        case "community":
          return <MemberCommunityScreen token={accessToken} onError={handleApiError} onNotice={showToast} />;
        case "wellness":
          return <MemberWellnessScreen token={accessToken} onError={handleApiError} onNotice={showToast} />;
        case "profile":
          return <MemberProfileScreen member={memberProfile} token={accessToken} onSignOut={signOut} />;
        default:
          return <MemberHomeScreen
            member={memberProfile}
            visits={memberVisits}
            notifications={memberNotifications}
            onNavigate={setScreen}
            onReadNotification={markNotificationRead}
          />;
      }
    }

    switch (screen) {
      case "members":
        return (
          <MembersScreen
            members={members}
            attendance={attendance}
            canManageRoles={userRole === "admin"}
            onAddMember={() => setAddMemberVisible(true)}
            onSuspendMember={suspendMember}
            onRestoreMember={restoreMember}
            onSetPassword={setMemberPassword}
            onSetRole={setMemberRole}
            onDeleteMember={deleteMember}
          />
        );
      case "attendance":
        return <AttendanceScreen
          members={members}
          attendance={attendance}
          onCheckin={openCheckin}
          onCheckOut={recordCheckout}
          onScanMember={() => setScreen("scanner")}
        />;
      case "scanner":
        return <MemberScannerScreen
          members={members}
          attendance={attendance}
          onBack={() => setScreen("attendance")}
          onCheckin={recordCheckin}
          onCheckOut={recordCheckout}
        />;
      case "plans":
        return (
          <PlansScreen
            members={members}
            plans={membershipPlans}
            onAddPlan={() => openPlanEditor()}
            onEditPlan={openPlanEditor}
            onRemovePlan={removePlan}
          />
        );
      case "payments":
        return <PaymentsScreen
          members={members}
          payments={payments}
          onRecordCash={() => setCashPaymentVisible(true)}
          onVerifyCash={verifyCashPayment}
        />;
      case "announcements":
        return <AnnouncementsScreen announcements={announcements} onPublish={publishAnnouncement} />;
      default:
        return <DashboardScreen
          members={members}
          attendance={attendance}
          payments={payments}
          notifications={adminNotifications}
          onReadNotification={markAdminNotificationRead}
          onNavigate={setScreen}
        />;
    }
  }

  return (
    <ThemeContext.Provider value={{ colors, isDark }}>
      <ApiSessionContext.Provider value={{ token: accessToken }}>
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
          <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
          {!accessToken
            ? <LoginScreen onLogin={signIn} />
            : dataLoading
              ? <View style={[styles.statusScreen, { backgroundColor: colors.background }]}><Text style={[styles.statusTitle, { color: colors.ink }]}>Connecting to Fitness Zone...</Text></View>
              : dataError
                ? <View style={[styles.statusScreen, { backgroundColor: colors.background }]}>
                  <Text style={[styles.statusTitle, { color: colors.ink }]}>Could not load gym data</Text>
                  <Text style={[styles.statusMessage, { color: colors.muted }]}>{dataError}</Text>
                  <Pressable onPress={() => setLoadAttempt((current) => current + 1)} style={styles.statusButton} accessibilityRole="button">
                    <Text style={[styles.statusButtonText, { color: colors.darkSurface }]}>Retry</Text>
                  </Pressable>
                  <Pressable onPress={signOut} style={styles.signOutButton} accessibilityRole="button">
                    <Text style={[styles.signOutText, { color: colors.muted }]}>Sign out</Text>
                  </Pressable>
                </View>
                : <>
                  {userRole !== "member"
                    ? <AppHeader
                      onAddMember={() => setAddMemberVisible(true)}
                      onNotifications={() => setScreen("dashboard")}
                      notificationCount={adminNotifications.filter((item) => !item.readAt).length}
                      onToggleTheme={() => setThemeOverride(!isDark)}
                      onLogout={signOut}
                      isDark={isDark}
                    />
                    : null}
                  <View style={styles.screen}>{renderScreen()}</View>
                  <BottomTabBar activeTab={screen === "scanner" ? "attendance" : screen} onChange={setScreen} memberMode={userRole === "member"} />
                  {userRole !== "member" && <>
                    <AddMemberModal visible={addMemberVisible} plans={membershipPlans} onClose={() => setAddMemberVisible(false)} onSave={addMember} />
                    <CashPaymentModal visible={cashPaymentVisible} members={members} plans={membershipPlans} onClose={() => setCashPaymentVisible(false)} onSave={recordCashPayment} />
                    <PlanEditorModal
                      visible={planEditorVisible}
                      plan={membershipPlans.find((item) => item.name === editingPlanName) || null}
                      plans={membershipPlans}
                      onClose={closePlanEditor}
                      onSave={savePlan}
                    />
                    <CheckinModal
                      visible={checkinVisible}
                      members={members}
                      attendance={attendance}
                      onClose={() => setCheckinVisible(false)}
                      onCheckin={recordCheckin}
                    />
                  </>}
                  <Toast message={toast} />
                </>}
        </SafeAreaView>
      </ApiSessionContext.Provider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 1200, alignSelf: "center" },
  statusScreen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  statusTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  statusMessage: { fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 8 },
  statusButton: { minHeight: 42, minWidth: 120, alignItems: "center", justifyContent: "center", marginTop: 18, borderRadius: 9, backgroundColor: "#f47b20" },
  statusButtonText: { color: "#1a1512", fontSize: 11, fontWeight: "700" },
  signOutButton: { padding: 12 },
  signOutText: { fontSize: 10, fontWeight: "600" },
});

async function imageUploadFile(uri, name) {
  const mimeTypes = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };
  const uriExtension = uri.split(/[?#]/)[0].split("/").pop()?.split(".").pop()?.toLowerCase();
  const extension = mimeTypes[uriExtension] ? uriExtension : "jpg";
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) throw new Error("Could not read the selected member photo.");
    const blob = await response.blob();
    const type = blob.type || mimeTypes[extension];
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) {
      throw new Error("Choose a JPEG, PNG, or WebP member photo.");
    }
    const fileExtension = Object.entries(mimeTypes).find(([, mimeType]) => mimeType === type)?.[0] || extension;
    return { part: blob, filename: `${name}.${fileExtension}` };
  }
  const file = new ExpoFile(uri);
  if (!file.exists) throw new Error("Could not read the selected member photo.");
  const type = file.type || mimeTypes[extension];
  if (!["image/jpeg", "image/png", "image/webp"].includes(type)) {
    throw new Error("Choose a JPEG, PNG, or WebP member photo.");
  }
  const fileExtension = Object.entries(mimeTypes).find(([, mimeType]) => mimeType === type)?.[0] || extension;
  return {
    part: {
      name: `${name}.${fileExtension}`,
      type,
      bytes: () => file.bytes(),
    },
    filename: `${name}.${fileExtension}`,
  };
}
