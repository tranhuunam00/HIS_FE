import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Col, DatePicker, Form, Input, InputNumber, Modal, Row, Select, Space, Statistic, Table, Tabs, Tag } from 'antd';
import { MedicineBoxOutlined, PlusOutlined, ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { pharmacyService } from '../../../services/expansionService';
import { medicalService } from '../../../services/medicalService';
import { apiError, ddmmyyyy } from '../../care/careUtils';
import '../../care/care.css';

const MOVEMENT_TAG = {
  IMPORT: { label: 'Nhập kho', color: 'green' },
  DISPENSE: { label: 'Xuất cấp phát', color: 'blue' },
  ADJUST: { label: 'Điều chỉnh', color: 'orange' },
  RETURN: { label: 'Hoàn nhập', color: 'cyan' },
};

/** Kho dược nội bộ & Nhà thuốc GPP: Quản lý lô/HSD, cảnh báo cận date và xuất đơn thuốc FEFO. */
export default function PharmacyPage() {
  const { message } = App.useApp();
  const [branchId] = useState(() => localStorage.getItem('activeBranchId') || undefined);
  const [warehouses, setWarehouses] = useState([]);
  const [warehouseId, setWarehouseId] = useState(null);
  const [inventory, setInventory] = useState({ summary: {}, batches: [] });
  const [prescriptions, setPrescriptions] = useState([]);
  const [movements, setMovements] = useState([]);
  const [dispenses, setDispenses] = useState([]);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [adjustBatch, setAdjustBatch] = useState(null);
  const [importForm] = Form.useForm();
  const [adjustForm] = Form.useForm();

  const loadAll = useCallback(async (selectedWh) => {
    setLoading(true);
    try {
      const whs = await pharmacyService.listWarehouses(branchId);
      setWarehouses(whs || []);
      const activeWh = selectedWh || whs?.[0]?.id || null;
      if (activeWh) setWarehouseId((prev) => prev || activeWh);

      const [inv, rxs, mvs, disps, meds] = await Promise.all([
        pharmacyService.getInventory({ warehouseId: activeWh, branchId }),
        pharmacyService.listPrescriptions(branchId),
        pharmacyService.listMovements(activeWh),
        pharmacyService.listDispenses(branchId),
        medicalService.getMedications(),
      ]);
      setInventory(inv || { summary: {}, batches: [] });
      setPrescriptions(rxs || []);
      setMovements(mvs || []);
      setDispenses(disps || []);
      setMedications(Array.isArray(meds) ? meds : meds?.items || meds?.data || []);
    } catch (err) {
      message.error(apiError(err, 'Không tải được dữ liệu kho dược'));
    } finally {
      setLoading(false);
    }
  }, [branchId, message]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleImport = async () => {
    const v = await importForm.validateFields();
    try {
      await pharmacyService.importBatch({
        warehouseId: v.warehouseId,
        medicationId: v.medicationId,
        batchNumber: v.batchNumber,
        expiryDate: v.expiryDate.format('YYYY-MM-DD'),
        quantity: v.quantity,
        unitCost: v.unitCost,
        sellingPrice: v.sellingPrice,
        minStockLevel: v.minStockLevel,
        supplierName: v.supplierName,
        note: v.note,
      });
      message.success('Đã nhập lô thuốc mới vào kho');
      setImportOpen(false);
      importForm.resetFields();
      loadAll(v.warehouseId);
    } catch (err) {
      message.error(apiError(err, 'Không nhập được kho'));
    }
  };

  const handleAdjust = async () => {
    const v = await adjustForm.validateFields();
    try {
      await pharmacyService.adjustBatch({
        batchId: adjustBatch.id,
        quantityDelta: v.quantityDelta,
        note: v.note,
      });
      message.success('Đã cập nhật tồn kho lô thuốc');
      setAdjustBatch(null);
      adjustForm.resetFields();
      loadAll(adjustBatch?.warehouseId || warehouseId);
    } catch (err) {
      message.error(apiError(err, 'Không điều chỉnh được tồn kho'));
    }
  };

  const handleDispensePrescription = async (rx) => {
    const wh = warehouseId || warehouses[0]?.id;
    if (!wh) return message.warning('Chưa có kho dược cho chi nhánh');
    const items = (rx.items || []).filter((i) => i.medicationId).map((i) => ({
      medicationId: i.medicationId,
      medicationName: i.medicationName,
      quantity: Math.max(1, Math.round(Number(i.quantity) || 1)),
    }));
    if (!items.length) return message.warning('Đơn thuốc chưa gắn mã thuốc từ danh mục');

    try {
      const res = await pharmacyService.dispense({
        warehouseId: wh,
        prescriptionId: rx.id,
        visitId: rx.visitId,
        patientId: rx.patientId,
        items,
      });
      message.success(`Đã xuất cấp phát ${res.dispenseCode} theo lô FEFO`);
      loadAll(wh);
    } catch (err) {
      message.error(apiError(err, 'Không đủ tồn kho để cấp phát đơn này'));
    }
  };

  const s = inventory.summary || {};

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Nhà thuốc GPP · Kho dược nội bộ</div>
          <h1 className="dcp-head__title">Quản lý kho dược theo lô &amp; Cấp phát FEFO</h1>
        </div>
        <Space>
          <Select
            style={{ width: 220 }}
            value={warehouseId}
            onChange={(v) => { setWarehouseId(v); loadAll(v); }}
            options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))}
          />
          <Button icon={<ReloadOutlined />} onClick={() => loadAll(warehouseId)} loading={loading}>Làm mới</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { importForm.setFieldsValue({ warehouseId: warehouseId || warehouses[0]?.id, expiryDate: dayjs().add(12, 'month'), minStockLevel: 10 }); setImportOpen(true); }}>
            Nhập lô mới
          </Button>
        </Space>
      </div>

      <Row gutter={[12, 12]}>
        <Col xs={12} md={6}><Card size="small"><Statistic title="Tổng đơn vị tồn" value={s.totalUnits || 0} prefix={<MedicineBoxOutlined />} /></Card></Col>
        <Col xs={12} md={6}><Card size="small"><Statistic title="Giá trị tồn kho (₫)" value={Math.round(s.inventoryValue || 0)} formatter={(v) => Math.round(Number(v) || 0).toLocaleString('vi-VN')} /></Card></Col>
        <Col xs={12} md={6}><Card size="small"><Statistic title="Lô cận date (≤ 60 ngày)" value={s.expiringSoonCount || 0} styles={{ content: { color: s.expiringSoonCount ? '#d97706' : undefined } }} prefix={<WarningOutlined />} /></Card></Col>
        <Col xs={12} md={6}><Card size="small"><Statistic title="Hết hạn / Dưới định mức" value={`${s.expiredCount || 0} / ${s.lowStockCount || 0}`} styles={{ content: { color: s.expiredCount ? '#dc2626' : undefined } }} /></Card></Col>
      </Row>

      <div className="dcp-card">
        <Tabs
          items={[
            {
              key: 'rx',
              label: `Cấp phát theo đơn (${prescriptions.filter((p) => !p.isDispensed).length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  loading={loading}
                  dataSource={prescriptions}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'Lượt khám', dataIndex: 'visitCode', width: 130 },
                    { title: 'Người bệnh', dataIndex: 'patientName', render: (v, r) => <b>{v} <small className="dcp-muted">({r.patientCode})</small></b> },
                    { title: 'Bác sĩ kê', dataIndex: 'doctorName', width: 170 },
                    {
                      title: 'Thuốc kê đơn',
                      render: (_, r) => (r.items || []).map((i) => `${i.medicationName} ×${i.quantity}`).join('; '),
                    },
                    {
                      title: 'Trạng thái',
                      width: 130,
                      render: (_, r) => (r.isDispensed ? <Tag color="green">Đã cấp phát</Tag> : <Tag color="gold">Chờ xuất</Tag>),
                    },
                    {
                      title: '',
                      width: 140,
                      render: (_, r) => !r.isDispensed && (
                        <Button size="small" type="primary" onClick={() => handleDispensePrescription(r)}>
                          Xuất FEFO
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'stock',
              label: `Tồn kho theo lô (${inventory.batches?.length || 0})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  loading={loading}
                  dataSource={inventory.batches || []}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Thuốc', render: (_, r) => <div><b>{r.medicationName}</b><div className="dcp-muted" style={{ fontSize: 11.5 }}>{r.activeIngredient}</div></div> },
                    { title: 'Số lô', dataIndex: 'batchNumber', width: 120 },
                    {
                      title: 'Hạn dùng',
                      dataIndex: 'expiryDate',
                      width: 140,
                      render: (v, r) => (
                        <Space size={4}>
                          <span>{ddmmyyyy(v)}</span>
                          {r.isExpired && <Tag color="red">Hết hạn</Tag>}
                          {r.isExpiringSoon && <Tag color="orange">Cận date</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: 'Tồn kho',
                      dataIndex: 'quantityOnHand',
                      width: 120,
                      render: (v, r) => (
                        <span style={{ color: r.isLowStock ? '#dc2626' : undefined, fontWeight: 700 }}>
                          {v} {r.unit} {r.isLowStock ? '⚠' : ''}
                        </span>
                      ),
                    },
                    { title: 'Giá bán (₫)', dataIndex: 'sellingPrice', width: 120, align: 'right', render: (v) => Number(v).toLocaleString('vi-VN') },
                    { title: 'Nhà cung cấp', dataIndex: 'supplierName', ellipsis: true },
                    {
                      title: '',
                      width: 90,
                      render: (_, r) => <Button size="small" onClick={() => setAdjustBatch(r)}>Điều chỉnh</Button>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'movements',
              label: `Nhật ký xuất–nhập–tồn (${movements.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={movements}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Mã phiếu', dataIndex: 'movementCode', width: 140 },
                    { title: 'Loại', dataIndex: 'type', width: 130, render: (v) => <Tag color={MOVEMENT_TAG[v]?.color}>{MOVEMENT_TAG[v]?.label || v}</Tag> },
                    { title: 'Thuốc', dataIndex: 'medicationName' },
                    { title: 'Số lượng', dataIndex: 'quantity', width: 100, align: 'right', render: (v) => <b>{v > 0 ? `+${v}` : v}</b> },
                    { title: 'Ghi chú', dataIndex: 'note' },
                    { title: 'Thời gian', dataIndex: 'createdAt', width: 120, render: ddmmyyyy },
                  ]}
                />
              ),
            },
            {
              key: 'dispenses',
              label: `Lịch sử cấp phát (${dispenses.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={dispenses}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Mã xuất', dataIndex: 'dispenseCode', width: 140 },
                    { title: 'Người bệnh', dataIndex: 'patientName', width: 180 },
                    { title: 'Chi tiết lô xuất', render: (_, r) => (r.items || []).map((i) => `${i.medicationName || i.medicationId} (${i.batchNumber}: ×${i.quantity})`).join(', ') },
                    { title: 'Thành tiền (₫)', dataIndex: 'totalAmount', width: 130, align: 'right', render: (v) => Number(v).toLocaleString('vi-VN') },
                    { title: 'Ngày xuất', dataIndex: 'createdAt', width: 120, render: ddmmyyyy },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>

      <Modal title="Nhập lô thuốc mới vào kho" open={importOpen} forceRender onCancel={() => setImportOpen(false)} onOk={handleImport} okText="Nhập kho" cancelText="Hủy">
        <Form form={importForm} layout="vertical" size="small">
          <Form.Item name="warehouseId" label="Kho nhập" rules={[{ required: true }]}>
            <Select options={warehouses.map((w) => ({ value: w.id, label: w.name }))} />
          </Form.Item>
          <Form.Item name="medicationId" label="Thuốc (danh mục HIS)" rules={[{ required: true, message: 'Chọn thuốc' }]}>
            <Select showSearch optionFilterProp="label" options={medications.map((m) => ({ value: m.id, label: `${m.name} (${m.concentration} · ${m.unit})` }))} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="batchNumber" label="Số lô" rules={[{ required: true }]}><Input placeholder="VD: LOT2612" /></Form.Item></Col>
            <Col span={12}><Form.Item name="expiryDate" label="Hạn sử dụng" rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}><Form.Item name="quantity" label="Số lượng" rules={[{ required: true }]}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={8}><Form.Item name="unitCost" label="Giá nhập" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={8}><Form.Item name="sellingPrice" label="Giá bán" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Row gutter={12}>
            <Col span={10}><Form.Item name="minStockLevel" label="Định mức tối thiểu"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={14}><Form.Item name="supplierName" label="Nhà cung cấp"><Input placeholder="Công ty dược..." /></Form.Item></Col>
          </Row>
          <Form.Item name="note" label="Ghi chú"><Input /></Form.Item>
        </Form>
      </Modal>

      <Modal title={`Điều chỉnh tồn lô ${adjustBatch?.batchNumber || ''}`} open={!!adjustBatch} forceRender onCancel={() => setAdjustBatch(null)} onOk={handleAdjust} okText="Lưu" cancelText="Hủy">
        <Form form={adjustForm} layout="vertical" size="small">
          <p>Tồn hiện tại: <b>{adjustBatch?.quantityOnHand} {adjustBatch?.unit}</b></p>
          <Form.Item name="quantityDelta" label="Số lượng thay đổi (+ nhập thêm / - hao hụt)" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} placeholder="-5 hoặc +10" />
          </Form.Item>
          <Form.Item name="note" label="Lý do điều chỉnh" rules={[{ required: true, message: 'Nhập lý do' }]}>
            <Input placeholder="Kiểm kê cuối tháng / hư hỏng..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
