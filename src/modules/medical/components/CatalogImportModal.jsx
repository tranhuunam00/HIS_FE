import { useState } from 'react';
import { Modal, Upload, Button, Table, Alert, Typography, Space, Statistic, Row, Col, message } from 'antd';
import { InboxOutlined, DownloadOutlined } from '@ant-design/icons';
import { medicalService } from '../../../services/medicalService';

const { Text } = Typography;
const CHUNK = 1000;

// Cột chấp nhận trong file (tiêu đề tiếng Việt hoặc tên trường), không phân biệt hoa thường/dấu cách
const KINDS = {
  icd10: {
    title: 'Nhập danh mục ICD-10 từ file',
    columns: { code: ['code', 'mã', 'ma', 'mã icd', 'mã bệnh', 'icd'], name: ['name', 'tên', 'tên bệnh', 'ten benh'], nameEn: ['nameen', 'tên tiếng anh', 'english'] },
    required: ['code', 'name'],
    template: 'Mã,Tên bệnh,Tên tiếng Anh\nI20,Cơn đau thắt ngực,Angina pectoris\nE78,Rối loạn chuyển hóa lipoprotein và tình trạng tăng lipid máu khác,Disorders of lipoprotein metabolism\n',
    upload: medicalService.importIcd10,
  },
  medication: {
    title: 'Nhập danh mục thuốc từ file',
    columns: {
      code: ['code', 'mã', 'mã thuốc'],
      name: ['name', 'tên', 'tên thuốc', 'biệt dược'],
      activeIngredient: ['activeingredient', 'hoạt chất'],
      concentration: ['concentration', 'hàm lượng', 'nồng độ'],
      unit: ['unit', 'đơn vị', 'đơn vị tính', 'dvt'],
      routeOfAdministration: ['routeofadministration', 'đường dùng'],
      usageUnit: ['usageunit', 'đơn vị dùng'],
      nationalCode: ['nationalcode', 'mã liên thông', 'mã quốc gia'],
      maxDosePerDay: ['maxdoseperday', 'liều tối đa/ngày', 'liều tối đa'],
      groupName: ['groupname', 'nhóm', 'nhóm thuốc'],
    },
    required: ['code', 'name', 'activeIngredient', 'concentration', 'unit'],
    template:
      'Mã thuốc,Tên thuốc,Hoạt chất,Hàm lượng,Đơn vị,Đường dùng,Nhóm thuốc\n' +
      'ATOR20,Atorvastatin 20mg,Atorvastatin,20mg,Viên,Uống,Hạ lipid máu\n' +
      'CEFTRI1G,Ceftriaxon 1g,Ceftriaxon,1g,Lọ,Tiêm,Kháng sinh\n',
    upload: medicalService.importMedications,
  },
};

/** Đọc CSV (dấu phẩy hoặc chấm phẩy, có ngoặc kép, BOM của Excel). */
function parseCsv(textIn) {
  const textStr = textIn.replace(/^\uFEFF/, '');
  const firstLine = textStr.split(/\r?\n/, 1)[0] || '';
  const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < textStr.length; i++) {
    const ch = textStr[i];
    if (quoted) {
      if (ch === '"' && textStr[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && textStr[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

const COLUMN_LABEL = {
  code: 'Mã', name: 'Tên', nameEn: 'Tên tiếng Anh', activeIngredient: 'Hoạt chất', concentration: 'Hàm lượng', unit: 'Đơn vị',
  routeOfAdministration: 'Đường dùng', usageUnit: 'Đơn vị dùng', nationalCode: 'Mã liên thông', maxDosePerDay: 'Liều tối đa/ngày', groupName: 'Nhóm',
};

const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

function mapRows(rows, kind) {
  const cfg = KINDS[kind];
  const header = (rows[0] || []).map(norm);
  const index = {};
  Object.entries(cfg.columns).forEach(([field, aliases]) => {
    const i = header.findIndex((h) => aliases.includes(h));
    if (i >= 0) index[field] = i;
  });
  const missing = cfg.required.filter((f) => index[f] === undefined);
  const items = rows.slice(1).map((r) =>
    Object.fromEntries(Object.entries(index).map(([field, i]) => [field, (r[i] ?? '').trim()])),
  );
  return { items, missing, mapped: Object.keys(index) };
}

export default function CatalogImportModal({ open, kind, onClose, onDone }) {
  const cfg = KINDS[kind];
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const reset = () => {
    setFileName('');
    setParsed(null);
    setResult(null);
    setProgress(0);
  };

  const readFile = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result || ''));
      setParsed(mapRows(rows, kind));
      setFileName(file.name);
      setResult(null);
    };
    reader.onerror = () => message.error('Không đọc được file');
    reader.readAsText(file, 'utf-8');
    return false; // không tự upload
  };

  const downloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + cfg.template], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = kind === 'icd10' ? 'mau-danh-muc-icd10.csv' : 'mau-danh-muc-thuoc.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleImport = async () => {
    if (!parsed?.items.length) return;
    setUploading(true);
    const total = { total: 0, created: 0, updated: 0, unchanged: 0, errors: [] };
    try {
      for (let start = 0; start < parsed.items.length; start += CHUNK) {
        const res = await cfg.upload(parsed.items.slice(start, start + CHUNK));
        total.total += res.total;
        total.created += res.created;
        total.updated += res.updated;
        total.unchanged += res.unchanged;
        // Số dòng theo file (dòng 1 là tiêu đề)
        total.errors.push(...(res.errors || []).map((e) => ({ ...e, row: e.row + start + 1 })));
        setProgress(Math.min(parsed.items.length, start + CHUNK));
      }
      setResult(total);
      message.success(`Đã nhập: ${total.created} mới, ${total.updated} cập nhật`);
      onDone?.();
    } catch (err) {
      message.error(err.response?.data?.message || 'Nhập danh mục thất bại');
      if (total.total) setResult(total);
    } finally {
      setUploading(false);
    }
  };

  const close = () => {
    reset();
    onClose();
  };

  return (
    <Modal
      title={cfg.title}
      open={open}
      onCancel={close}
      width={720}
      destroyOnHidden
      footer={
        result ? (
          <Button type="primary" onClick={close}>Xong</Button>
        ) : (
          <Space>
            <Button onClick={close}>Đóng</Button>
            <Button
              type="primary"
              loading={uploading}
              disabled={!parsed?.items.length || parsed.missing.length > 0}
              onClick={handleImport}
            >
              {uploading ? `Đang nhập ${progress}/${parsed?.items.length}` : `Nhập ${parsed?.items.length || 0} dòng`}
            </Button>
          </Space>
        )
      }
    >
      <Space orientation="vertical" style={{ width: '100%' }} size={12}>
        <Text type="secondary">
          File CSV (Excel: Lưu thành → CSV UTF-8), dòng đầu là tiêu đề cột. Mã đã có sẽ được cập nhật, mã mới được thêm.{' '}
          <Button type="link" size="small" icon={<DownloadOutlined />} onClick={downloadTemplate} style={{ padding: 0 }}>
            Tải file mẫu
          </Button>
        </Text>

        {!result && (
          <Upload.Dragger accept=".csv,.txt" maxCount={1} showUploadList={false} beforeUpload={readFile}>
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p className="ant-upload-text">{fileName || 'Kéo thả hoặc bấm để chọn file CSV'}</p>
          </Upload.Dragger>
        )}

        {parsed && parsed.missing.length > 0 && (
          <Alert
            type="error"
            showIcon
            title={`File thiếu cột bắt buộc: ${parsed.missing.join(', ')}`}
            description="Đối chiếu tiêu đề cột với file mẫu."
          />
        )}

        {parsed && !parsed.missing.length && !result && (
          <>
            <Text>
              Đọc được <b>{parsed.items.length}</b> dòng · cột nhận diện: {parsed.mapped.map((f) => COLUMN_LABEL[f] || f).join(', ')}
            </Text>
            <Table
              size="small"
              rowKey="__row"
              pagination={false}
              scroll={{ x: 'max-content' }}
              dataSource={parsed.items.slice(0, 5).map((r, i) => ({ ...r, __row: i }))}
              columns={parsed.mapped.map((f) => ({ title: COLUMN_LABEL[f] || f, dataIndex: f, key: f }))}
            />
          </>
        )}

        {result && (
          <>
            <Row gutter={12}>
              <Col span={6}><Statistic title="Thêm mới" value={result.created} /></Col>
              <Col span={6}><Statistic title="Cập nhật" value={result.updated} /></Col>
              <Col span={6}><Statistic title="Không đổi" value={result.unchanged} /></Col>
              <Col span={6}><Statistic title="Lỗi" value={result.errors.length} /></Col>
            </Row>
            {result.errors.length > 0 && (
              <Table
                size="small"
                rowKey={(r) => `${r.row}-${r.code}`}
                pagination={{ pageSize: 8, size: 'small' }}
                dataSource={result.errors}
                columns={[
                  { title: 'Dòng', dataIndex: 'row', width: 70 },
                  { title: 'Mã', dataIndex: 'code', width: 110 },
                  { title: 'Lỗi', dataIndex: 'message' },
                ]}
              />
            )}
          </>
        )}
      </Space>
    </Modal>
  );
}
