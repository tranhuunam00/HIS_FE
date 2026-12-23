import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { App, Badge, Button, Empty, Input, Modal, Segmented, Select, Space, Tag, Tabs } from 'antd';
import { AudioMutedOutlined, AudioOutlined, HistoryOutlined, PhoneOutlined, VideoCameraOutlined } from '@ant-design/icons';
import { realtimeService } from '../../../services/expansionService';
import { patientService } from '../../../services/patientService';
import { authAdminService } from '../../../services/authAdminService';
import { careService } from '../../../services/careService';
import { ChatComposer, ChatThread } from '../components/CallChat';
import { connectStaffRealtimeSocket, createPeerConnection, ICE_SERVERS } from '../../../services/realtimeSocket';

let iceCache = null;
const loadIceServers = async () => {
  if (iceCache) return iceCache;
  try {
    const res = await realtimeService.getIceServers();
    if (res?.iceServers?.length) iceCache = res.iceServers;
  } catch {
    /* STUN mặc định */
  }
  return iceCache || ICE_SERVERS;
};
import { apiError, ddmm, hhmm } from '../careUtils';
import { acquireLocalMedia, describeCameraError } from '../localMedia';
import { startRingbackTone, stopRingbackTone, unlockCallAudio } from '../../../utils/callTone';
import TelehealthConditionsModal from '../components/TelehealthConditionsModal';
import '../care.css';

/**
 * Trung tâm Khám từ xa WebRTC & Chat Realtime 2 chiều dành cho Bác sĩ / Điều dưỡng.
 */
export default function TelehealthChatPage() {
  const { message } = App.useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => (searchParams.get('room') ? 'calls' : 'chats'));
  const autoOpenedConvRef = useRef(null);
  const autoJoinedRoomRef = useRef(null);
  const [conversations, setConversations] = useState([]);
  const [myStaffId, setMyStaffId] = useState(null);
  const myStaffIdRef = useRef(null);
  useEffect(() => {
    myStaffIdRef.current = myStaffId;
  }, [myStaffId]);
  const [convFilter, setConvFilter] = useState('mine');
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [transcript, setTranscript] = useState(null);
  const [patientOptions, setPatientOptions] = useState([]);
  const [pushStatus, setPushStatus] = useState({ fcmConfigured: false });

  // WebRTC state
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [inCall, setInCall] = useState(false);
  const [peerConnected, setPeerConnected] = useState(false);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [callSummary, setCallSummary] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [conditionsOpen, setConditionsOpen] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const activeConvRef = useRef(null);
  activeConvRef.current = activeConv;
  const endingByMeRef = useRef(false);
  const openConversationRef = useRef(null);
  const loadAllRef = useRef(null);

  const loadAll = useCallback(async () => {
    try {
      const branchId = localStorage.getItem('activeBranchId') || undefined;
      const [convs, sess, push] = await Promise.all([
        realtimeService.listConversations(branchId),
        realtimeService.listSessions(),
        realtimeService.getPushStatus(),
      ]);
      setConversations(convs || []);
      setSessions(sess || []);
      setPushStatus(push || { fcmConfigured: false });
    } catch (err) {
      message.error(apiError(err, 'Không tải được dữ liệu trực tuyến'));
    }
  }, [message]);

  useEffect(() => {
    authAdminService
      .getCurrentUser()
      .then((u) => {
        setMyStaffId(u?.staffId || null);
        setIsAdmin(u?.roleName === 'ADMIN');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
    const sock = connectStaffRealtimeSocket();
    if (!sock) return undefined;

    const onMsg = (payload) => {
      const msg = payload?.message || payload;
      if (!msg) return;
      if (activeConvRef.current?.id === msg.conversationId) {
        setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      }
      loadAll();
    };
    const onNotif = (n) => {
      if (n?.type === 'TELEHEALTH_WAITING') {
        message.info(`Bệnh nhân đang chờ khám từ xa (${n.body})`);
        loadAll();
      } else if (n?.type === 'CARE_CHAT') {
        loadAll();
      }
    };
    sock.on('chat:message', onMsg);
    sock.on('notification:new', onNotif);
    return () => {
      sock.off('chat:message', onMsg);
      sock.off('notification:new', onNotif);
    };
  }, [loadAll, message]);

  const visibleConvs = conversations.filter((c) =>
    convFilter === 'all' ? true : convFilter === 'shared' ? !c.assignedStaffId : c.assignedStaffId && c.assignedStaffId === myStaffId,
  );

  const openConversation = async (conv) => {
    setActiveConv(conv);
    try {
      const msgs = await realtimeService.listMessages(conv.id);
      setMessages(msgs || []);
      await realtimeService.markRead(conv.id);
      connectStaffRealtimeSocket()?.emit('chat:join', { conversationId: conv.id });
      setConversations((prev) => prev.map((c) => (c.id === conv.id ? { ...c, unreadStaff: 0 } : c)));
    } catch (err) {
      message.error(apiError(err, 'Không tải được tin nhắn'));
    }
  };

  useEffect(() => {
    openConversationRef.current = openConversation;
    loadAllRef.current = loadAll;
  });

  // Mở từ chuông thông báo (?conv=...) → mở đúng hội thoại
  useEffect(() => {
    const convId = searchParams.get('conv');
    if (!convId || autoOpenedConvRef.current === convId || !conversations.length) return;
    const target = conversations.find((c) => c.id === convId);
    if (target) {
      autoOpenedConvRef.current = convId;
      Promise.resolve().then(() => {
        setActiveTab('chats');
        openConversation(target);
        setSearchParams({}, { replace: true });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, conversations]);

  const searchPatients = async (q) => {
    if (!q || q.length < 2) return setPatientOptions([]);
    try {
      const res = await patientService.getPatients(q);
      const list = Array.isArray(res) ? res : res?.items || res?.data || [];
      setPatientOptions(list.map((p) => ({ value: p.id, label: `${p.fullName} · ${p.phone || p.patientCode}` })));
    } catch {
      setPatientOptions([]);
    }
  };

  const startConvForPatient = async (patientId) => {
    if (!patientId) return;
    try {
      const branchId = localStorage.getItem('activeBranchId') || undefined;
      const conv = await realtimeService.openConversation({ patientId, branchId });
      await loadAll();
      await openConversation(conv);
    } catch (err) {
      message.error(apiError(err, 'Không mở được hội thoại'));
    }
  };

  /** Gửi tin (chữ hoặc tệp) vào hội thoại đang mở: ưu tiên WebSocket, lỗi thì gọi REST */
  const sendChat = async (payload) => {
    if (!activeConv) return;
    const convId = activeConv.id;
    const push = (msg) => setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
    const sock = connectStaffRealtimeSocket();
    if (sock?.connected) {
      try {
        const ack = await new Promise((resolve, reject) => {
          sock.emit('chat:send', { conversationId: convId, ...payload }, (res) => (res?.id ? resolve(res) : reject(new Error('fallback'))));
        });
        push(ack);
        return;
      } catch {
        /* chuyển sang REST */
      }
    }
    push(await realtimeService.sendMessage(convId, payload));
  };
  const chatError = (err) => message.error(apiError(err, err?.message || 'Không gửi được tin nhắn'));

  const openTranscript = async (s) => {
    setTranscript({ session: s, loading: true, messages: [] });
    try {
      const res = await realtimeService.getTranscript(s.id);
      setTranscript({ session: { ...s, ...res.session }, loading: false, messages: res.messages || [] });
    } catch (err) {
      setTranscript(null);
      message.error(apiError(err, 'Không tải được lịch sử cuộc gọi'));
    }
  };

  // --- WebRTC Doctor Call ---
  const cleanupCallMedia = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setPeerConnected(false);
    setInCall(false);
  }, []);

  const joinCallRoom = useCallback(async (sessionObj) => {
    if (!sessionObj?.roomCode) return;
    cleanupCallMedia();
    setActiveSession(sessionObj);
    setInCall(true);
    const iceServers = await loadIceServers();
    // Mở luôn khung chat với người bệnh này để vừa gọi vừa nhắn trên nền tảng
    // Hội thoại riêng bác sĩ ↔ người bệnh: app người bệnh cũng mở đúng hội thoại này để chat/gửi tệp trong cuộc gọi
    const cur = activeConvRef.current;
    if (sessionObj.patientId && !(cur?.patientId === sessionObj.patientId && (cur.assignedStaffId || null) === (myStaffIdRef.current || null))) {
      const branchId = localStorage.getItem('activeBranchId') || undefined;
      realtimeService
        .openConversation({ patientId: sessionObj.patientId, branchId })
        .then((conv) => openConversationRef.current?.(conv))
        .catch(() => {});
    }

    const sock = connectStaffRealtimeSocket();
    if (!sock) return message.error('Chưa kết nối được WebSocket');

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        // Tránh camera hồng ngoại (Windows Hello) và báo đúng nguyên nhân khi không mở được camera
        const { stream, cameraError } = await acquireLocalMedia(navigator.mediaDevices);
        if (stream) {
          localStreamRef.current = stream;
          const videoEl = localVideoRef.current;
          if (videoEl) videoEl.srcObject = stream;
          if (!stream.getVideoTracks().length) {
            message.warning({ content: describeCameraError(cameraError), duration: 10 });
          } else if (videoEl) {
            // Camera "bật" nhưng không ra khung hình nào (bị app khác chiếm / tắt bằng phím camera)
            setTimeout(() => {
              const track = localStreamRef.current?.getVideoTracks()[0];
              if (localVideoRef.current === videoEl && track?.readyState === 'live' && track.enabled && !videoEl.videoWidth) {
                message.warning({ content: describeCameraError({ name: 'NotReadableError' }), duration: 10 });
              }
            }, 5000);
          }
        } else {
          message.warning({
            content: 'Không bật được MICRO/camera trên máy này — người bệnh sẽ KHÔNG nghe thấy bạn. Kiểm tra quyền micro của trình duyệt (biểu tượng ổ khóa trên thanh địa chỉ).',
            duration: 10,
          });
        }
      }
    } catch {
      message.warning('Không truy cập được camera/micro trình duyệt — vẫn vào phòng nhận hình người bệnh');
    }

    // ICE candidate đến trước khi có remote description → giữ lại, áp dụng sau (tránh rơi mất)
    let pendingIce = [];
    const flushIce = async (pc) => {
      const list = pendingIce;
      pendingIce = [];
      for (const c of list) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch((err) => console.warn('[webrtc] addIceCandidate', err));
      }
    };

    const ensurePeer = () => {
      if (pcRef.current) return pcRef.current;
      const pc = createPeerConnection(iceServers);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current));
      }
      // Máy không có mic/webcam vẫn phải NHẬN được tiếng & hình người bệnh:
      // thiếu dòng media nào thì khai báo nhận-một-chiều (nếu không, offer rỗng → không kết nối)
      ['audio', 'video'].forEach((kind) => {
        if (!pc.getTransceivers().some((t) => (t.sender.track?.kind || t.receiver.track?.kind) === kind)) {
          pc.addTransceiver(kind, { direction: 'recvonly' });
        }
      });
      pc.onicecandidate = (e) => {
        if (e.candidate) sock.emit('rtc:ice', { roomCode: sessionObj.roomCode, candidate: e.candidate });
      };
      pc.ontrack = (e) => {
        if (remoteVideoRef.current && e.streams[0]) {
          remoteVideoRef.current.srcObject = e.streams[0];
          remoteVideoRef.current.play?.().catch(() => {});
          // Chỉ báo "đã kết nối" khi ICE nối thật (onconnectionstatechange), tránh báo sai rồi tút lại
        }
      };
      pc.onconnectionstatechange = () => {
        console.info('[webrtc] connectionState', pc.connectionState);
        if (pc.connectionState === 'connected') setPeerConnected(true);
        else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) setPeerConnected(false);
        if (pc.connectionState === 'failed') {
          message.error('Không nối được đường truyền với người bệnh (mạng di động/NAT chặn — cần máy chủ TURN).', 8);
        }
      };
      pcRef.current = pc;
      return pc;
    };

    sock.off('rtc:peer-joined');
    sock.off('rtc:offer');
    sock.off('rtc:answer');
    sock.off('rtc:ice');
    sock.off('rtc:peer-left');
    sock.off('rtc:ended');

    // Người bệnh bấm Kết thúc / Từ chối: máy bác sĩ thoát cuộc gọi luôn
    sock.on('rtc:ended', (payload) => {
      if (payload?.roomCode !== sessionObj.roomCode || endingByMeRef.current) return;
      sock.emit('rtc:leave', { roomCode: sessionObj.roomCode });
      sock.off('rtc:ended');
      message.info(`${payload.endedByName || 'Người bệnh'} đã kết thúc cuộc gọi`);
      cleanupCallMedia();
      setActiveSession(null);
      loadAllRef.current?.();
    });
    sock.on('rtc:peer-joined', () => {
      // Mới vào phòng (peersInRoom > 0) sẽ chủ động gửi offer để tránh 2 đầu gửi offer cùng lúc (WebRTC glare)
      ensurePeer();
    });
    sock.on('rtc:offer', async ({ sdp }) => {
      try {
        let pc = ensurePeer();
        if (pc.signalingState !== 'stable') {
          // Phiên cũ kẹt giữa chừng (người bệnh vào lại / gửi lại offer): dựng kết nối mới
          pc.close();
          pcRef.current = null;
          pc = ensurePeer();
        }
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sock.emit('rtc:answer', { roomCode: sessionObj.roomCode, sdp: answer });
      } catch (err) {
        console.error('[webrtc] Xử lý offer thất bại', err);
      }
    });
    sock.on('rtc:answer', async ({ sdp }) => {
      try {
        const pc = pcRef.current;
        if (pc && pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await flushIce(pc);
        }
      } catch (err) {
        console.error('[webrtc] Xử lý answer thất bại', err);
      }
    });
    sock.on('rtc:ice', async ({ candidate }) => {
      if (!candidate) return;
      const pc = pcRef.current;
      if (!pc || !pc.remoteDescription) {
        pendingIce.push(candidate);
        return;
      }
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch((err) => console.warn('[webrtc] addIceCandidate', err));
    });
    sock.on('rtc:peer-left', () => {
      pendingIce = [];
      setPeerConnected(false);
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      pcRef.current?.close();
      pcRef.current = null;
    });

    const emitJoin = () => {
      sock.emit('rtc:join', { roomCode: sessionObj.roomCode }, async (ack) => {
        if (ack?.peersInRoom > 0) {
          try {
            const pc = ensurePeer();
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sock.emit('rtc:offer', { roomCode: sessionObj.roomCode, sdp: offer });
          } catch (err) {
            console.error('[webrtc] Tạo offer thất bại', err);
          }
        }
      });
    };
    if (sock.connected) emitJoin();
    else sock.once('connect', emitJoin);
  }, [cleanupCallMedia, message]);

  // Tự động nhận máy ngay nếu mở từ thông báo cuộc gọi đến (?room=DCARE-XXXX)
  useEffect(() => {
    const room = searchParams.get('room');
    if (!room || autoJoinedRoomRef.current === room || !sessions.length) return;
    const target = sessions.find((s) => s.roomCode === room && s.status !== 'ENDED');
    if (target) {
      autoJoinedRoomRef.current = room;
      setActiveTab('calls');
      joinCallRoom(target);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, sessions, joinCallRoom, setSearchParams]);

  const endCallSession = async () => {
    endingByMeRef.current = true;
    const sock = connectStaffRealtimeSocket();
    sock?.off('rtc:ended');
    if (activeSession?.roomCode) sock?.emit('rtc:leave', { roomCode: activeSession.roomCode });
    if (activeSession?.id) {
      await realtimeService.endSession(activeSession.id, { callSummary }).catch(() => {});
    }
    setCallSummary('');
    cleanupCallMedia();
    setActiveSession(null);
    endingByMeRef.current = false;
    loadAll();
  };

  const createCallForActivePatient = async () => {
    if (!activeConv?.patientId) return;
    unlockCallAudio();
    try {
      const sess = await realtimeService.createSession({ patientId: activeConv.patientId });
      await loadAll();
      await joinCallRoom(sess);
    } catch (err) {
      message.error(apiError(err, 'Không tạo được phòng khám từ xa'));
    }
  };

  useEffect(() => {
    localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = mic; });
    localStreamRef.current?.getVideoTracks().forEach((t) => { t.enabled = cam; });
  }, [mic, cam]);

  useEffect(() => () => cleanupCallMedia(), [cleanupCallMedia]);

  // "Tút... tút..." cho bác sĩ trong lúc chờ người bệnh nghe máy / vào phòng
  useEffect(() => {
    if (inCall && !peerConnected) {
      startRingbackTone();
      return () => stopRingbackTone();
    }
    stopRingbackTone();
    return undefined;
  }, [inCall, peerConnected]);

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">D-CARE Pro · Trực tuyến</div>
          <h1 className="dcp-head__title">Khám từ xa WebRTC &amp; Chat điều phối</h1>
        </div>
        <Space>
          <Button onClick={() => setConditionsOpen(true)}>Danh mục bệnh khám từ xa</Button>
          <Tag color={pushStatus.fcmConfigured ? 'green' : 'default'}>
            {pushStatus.fcmConfigured ? 'FCM Push đã bật' : 'WebSocket In-App (chưa cấu hình FCM)'}
          </Tag>
          <Select
            showSearch
            style={{ width: 260 }}
            placeholder="+ Mở chat với người bệnh..."
            filterOption={false}
            onSearch={searchPatients}
            onChange={startConvForPatient}
            options={patientOptions}
            notFoundContent={null}
          />
        </Space>
      </div>

      <div className="dcp-grid" style={{ gridTemplateColumns: 'minmax(280px, 0.85fr) minmax(0, 2fr)' }}>
        <div className="dcp-card" style={{ alignSelf: 'start' }}>
          <Tabs
            size="small"
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'chats',
                label: `Hội thoại (${conversations.length})`,
                children: (
                  <>
                  <Segmented
                    size="small"
                    block
                    style={{ marginBottom: 8 }}
                    value={convFilter}
                    onChange={setConvFilter}
                    options={[
                      { value: 'mine', label: `Gửi cho tôi (${conversations.filter((c) => c.assignedStaffId && c.assignedStaffId === myStaffId).length})` },
                      { value: 'shared', label: `Điều phối chung (${conversations.filter((c) => !c.assignedStaffId).length})` },
                      { value: 'all', label: 'Tất cả' },
                    ]}
                  />
                  {visibleConvs.length === 0 ? (
                  <Empty description={convFilter === 'mine' ? 'Chưa có người bệnh nào nhắn riêng cho bạn' : 'Chưa có hội thoại nào'} />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {visibleConvs.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => openConversation(c)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: `1px solid ${activeConv?.id === c.id ? '#057f71' : '#e2e8f0'}`,
                          background: activeConv?.id === c.id ? '#ecfdf5' : '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <b>{c.patientName || c.title}</b>
                          {c.unreadStaff > 0 && <Badge count={c.unreadStaff} />}
                        </div>
                        <div style={{ marginTop: 2 }}>
                          <Tag color={!c.assignedStaffId ? 'blue' : c.assignedStaffId === myStaffId ? 'green' : 'default'} style={{ fontSize: 11 }}>
                            {!c.assignedStaffId ? 'Điều phối chung' : c.assignedStaffId === myStaffId ? 'Gửi cho tôi' : `Gửi ${c.assignedStaffName || 'nhân viên khác'}`}
                          </Tag>
                        </div>
                        <div className="dcp-muted" style={{ fontSize: 12, marginTop: 2 }}>
                          {c.lastMessagePreview || 'Chưa có tin nhắn'}
                        </div>
                      </button>
                    ))}
                  </div>
                  )}
                  </>
                ),
              },
              {
                key: 'calls',
                label: `Phòng Video (${sessions.filter((s) => s.status !== 'ENDED').length})`,
                children: sessions.length === 0 ? (
                  <Empty description="Chưa có phiên WebRTC" />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sessions.map((s) => (
                      <div key={s.id} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>
                            <b>{s.patientName || 'Người bệnh'}</b>
                            <span className="dcp-muted" style={{ fontSize: 11.5, marginLeft: 6 }}>{s.roomCode}</span>
                          </span>
                          <Tag color={s.status === 'ACTIVE' ? 'green' : s.status === 'WAITING' ? 'gold' : 'default'}>{s.status}</Tag>
                        </div>
                        <div className="dcp-muted" style={{ fontSize: 11.5, margin: '4px 0 8px' }}>
                          {ddmm(s.createdAt)} {hhmm(s.createdAt)}
                          {s.conditionName ? ` · Lý do: ${s.conditionName}` : ''}
                          {s.durationSeconds != null ? ` · ${s.durationSeconds}s` : ''}
                          {s.messageCount > 0 ? ` · 💬 ${s.messageCount}` : ''}
                          {s.fileCount > 0 ? ` · 📎 ${s.fileCount}` : ''}
                        </div>
                        <Space size={6} wrap>
                          {s.status !== 'ENDED' && (
                            <Button size="small" type="primary" icon={<VideoCameraOutlined />} onClick={() => joinCallRoom(s)}>
                              Vào phòng gọi WebRTC
                            </Button>
                          )}
                          {s.status === 'ENDED' && (
                            <Button size="small" icon={<HistoryOutlined />} onClick={() => openTranscript(s)}>
                              Xem lịch sử
                            </Button>
                          )}
                        </Space>
                      </div>
                    ))}
                  </div>
                ),
              },
            ]}
          />
        </div>

        <div className="dcp-stack">
          {inCall && activeSession && (
            <div className="dcp-card" style={{ background: '#0b192c', color: '#fff', borderColor: '#1e3a5f' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <Tag color={peerConnected ? 'green' : 'gold'}>
                    {peerConnected ? '● Đang kết nối P2P với người bệnh' : '○ Đang chờ người bệnh tham gia'}
                  </Tag>
                  <b style={{ marginLeft: 8 }}>{activeSession.patientName ? `${activeSession.patientName} · ` : ''}Phòng {activeSession.roomCode}</b>
                  {activeSession.conditionName && <div style={{ fontSize: 12, marginTop: 4, opacity: 0.85 }}>Lý do khám: {activeSession.conditionName}</div>}
                </div>
                <Space>
                  <Button
                    size="small"
                    icon={mic ? <AudioOutlined /> : <AudioMutedOutlined />}
                    onClick={() => setMic((m) => !m)}
                  >
                    {mic ? 'Mic bật' : 'Mic tắt'}
                  </Button>
                  <Button size="small" icon={<VideoCameraOutlined />} onClick={() => setCam((c) => !c)}>
                    {cam ? 'Cam bật' : 'Cam tắt'}
                  </Button>
                  <Button size="small" danger type="primary" icon={<PhoneOutlined />} onClick={endCallSession}>
                    Kết thúc
                  </Button>
                </Space>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(260px, 1fr)', gap: 12 }}>
                <div style={{ position: 'relative' }}>
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    style={{ width: '100%', height: 400, borderRadius: 12, background: '#07111d', objectFit: 'cover', display: 'block' }}
                  />
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ position: 'absolute', right: 10, bottom: 10, width: 150, height: 110, borderRadius: 10, background: '#112238', objectFit: 'cover', border: '2px solid #1e3a5f' }}
                  />
                </div>
                {/* Chat & gửi tệp ngay trong cuộc gọi (lưu vào lịch sử của cuộc gọi này) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                    Tin nhắn trong cuộc gọi{activeConv ? ` · ${activeConv.patientName || activeConv.title}` : ''}
                  </div>
                  <ChatThread compact height={318} messages={activeConv ? messages : []} emptyText={activeConv ? 'Nhắn tin hoặc gửi ảnh, tệp kết quả cho người bệnh' : 'Đang mở hội thoại...'} />
                  <ChatComposer
                    disabled={!activeConv}
                    onSend={sendChat}
                    uploadFile={careService.uploadFile}
                    onError={chatError}
                    placeholder="Nhắn cho người bệnh..."
                  />
                </div>
              </div>
              <Input
                style={{ marginTop: 10 }}
                placeholder="Tóm tắt buổi tư vấn từ xa (tùy chọn)..."
                value={callSummary}
                onChange={(e) => setCallSummary(e.target.value)}
              />
            </div>
          )}

          {!(inCall && activeSession && activeConv?.patientId === activeSession.patientId) && (
          <div className="dcp-card">
            {!activeConv ? (
              <Empty description="Chọn một hội thoại bên trái hoặc tìm người bệnh để bắt đầu chat / gọi WebRTC" />
            ) : (
              <>
                <div className="dcp-card__head">
                  <div>
                    <div className="dcp-card__title">{activeConv.patientName || activeConv.title}</div>
                    <div className="dcp-muted" style={{ fontSize: 12 }}>
                      {activeConv.patientPhone || 'Hồ sơ D-CARE'} ·{' '}
                      {!activeConv.assignedStaffId ? 'Điều phối chung (mọi nhân viên trực)' : activeConv.assignedStaffId === myStaffId ? 'Người bệnh nhắn riêng cho bạn' : `Nhắn riêng cho ${activeConv.assignedStaffName || 'nhân viên khác'}`}
                    </div>
                  </div>
                  <Button type="primary" icon={<VideoCameraOutlined />} onClick={createCallForActivePatient}>
                    Mở phòng gọi WebRTC
                  </Button>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <ChatThread messages={messages} />
                </div>
                <ChatComposer onSend={sendChat} uploadFile={careService.uploadFile} onError={chatError} placeholder="Nhập tin nhắn trả lời người bệnh..." />
              </>
            )}
          </div>
          )}
        </div>
      </div>

      <Modal
        open={!!transcript}
        onCancel={() => setTranscript(null)}
        footer={null}
        width={640}
        title={transcript ? `Lịch sử cuộc gọi · ${transcript.session.patientName || 'Người bệnh'} · ${transcript.session.roomCode}` : ''}
      >
        {transcript && (
          <>
            <div className="dcp-muted" style={{ fontSize: 12.5, marginBottom: 8 }}>
              {ddmm(transcript.session.createdAt)} {hhmm(transcript.session.createdAt)}
              {transcript.session.durationSeconds != null ? ` · ${Math.floor(transcript.session.durationSeconds / 60)} phút ${transcript.session.durationSeconds % 60} giây` : ''}
              {transcript.session.doctorName ? ` · ${transcript.session.doctorName}` : ''}
            </div>
            {transcript.session.callSummary && (
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: '8px 12px', marginBottom: 10 }}>
                <b>Tóm tắt:</b> {transcript.session.callSummary}
              </div>
            )}
            {transcript.loading ? (
              <div className="dcp-muted">Đang tải...</div>
            ) : (
              <ChatThread messages={transcript.messages} height={380} emptyText="Không có tin nhắn hay tệp nào trong cuộc gọi này" />
            )}
          </>
        )}
      </Modal>
      <TelehealthConditionsModal open={conditionsOpen} onClose={() => setConditionsOpen(false)} canEdit={isAdmin} />
    </div>
  );
}
