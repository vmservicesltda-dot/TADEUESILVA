const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Permite seu site acessar o backend
app.use(cors({
  origin: ['http://127.0.0.1:5500', 'http://localhost:5500', 'https://seusite.netlify.app']
}));
app.use(express.json());

// Configurações Cielo
const CIELO_CONFIG = {
  sandbox: {
    url: 'https://apisandbox.cieloecommerce.cielo.com.br',
    merchantId: process.env.CIELO_MERCHANT_ID_SANDBOX || '',
    merchantKey: process.env.CIELO_MERCHANT_KEY_SANDBOX || ''
  },
  production: {
    url: 'https://api.cieloecommerce.cielo.com.br',
    merchantId: process.env.CIELO_MERCHANT_ID || '',
    merchantKey: process.env.CIELO_MERCHANT_KEY || ''
  }
};

// Rota de teste
app.get('/', (req, res) => {
  res.json({ 
    message: 'Backend Cielo funcionando!',
    instrucoes: 'Use POST /api/payment para pagamentos'
  });
});

// ROTA PRINCIPAL DE PAGAMENTO
app.post('/api/payment', async (req, res) => {
  console.log('📦 Recebendo pagamento...');
  
  try {
    const paymentData = req.body;
    
    // Dados mínimos
    if (!paymentData.cardNumber || !paymentData.amount) {
      return res.status(400).json({
        success: false,
        error: 'Dados faltando'
      });
    }

    // USAR SANDBOX para testes (mude para false depois)
    const useSandbox = true; // ← MUDE PARA FALSE QUANDO FOR PARA PRODUÇÃO
    const config = useSandbox ? CIELO_CONFIG.sandbox : CIELO_CONFIG.production;

    // Dados para Cielo
    const cieloData = {
      MerchantOrderId: `PED${Date.now()}`,
      Customer: {
        Name: paymentData.customerName || "Cliente",
        Identity: (paymentData.customerCPF || "12345678909").replace(/\D/g, ''),
        Email: paymentData.customerEmail || "cliente@email.com"
      },
      Payment: {
        Type: 'CreditCard',
        Amount: paymentData.amount,
        Installments: 1,
        CreditCard: {
          CardNumber: paymentData.cardNumber.replace(/\D/g, ''),
          Holder: paymentData.cardHolder || "Titular",
          ExpirationDate: paymentData.cardExpiry.replace(/\D/g, '').substring(0, 4),
          SecurityCode: paymentData.cardCVC,
          Brand: getCardBrand(paymentData.cardNumber)
        }
      }
    };

    // Chamar API Cielo
    const response = await axios.post(
      `${config.url}/1/sales`,
      cieloData,
      {
        headers: {
          'MerchantId': config.merchantId,
          'MerchantKey': config.merchantKey,
          'Content-Type': 'application/json'
        }
      }
    );

    const result = response.data;
    
    // Verificar se foi aprovado
    if (result.Payment?.Status === 1 || result.Payment?.Status === 2) {
      res.json({
        success: true,
        message: 'Pagamento aprovado!',
        paymentId: result.Payment.PaymentId,
        tid: result.Payment.Tid
      });
    } else {
      res.status(400).json({
        success: false,
        error: 'Pagamento não aprovado',
        details: result.Payment?.ReturnMessage
      });
    }

  } catch (error) {
    console.error('❌ Erro:', error.response?.data || error.message);
    
    res.status(500).json({
      success: false,
      error: 'Erro no servidor',
      details: error.response?.data?.Message || error.message
    });
  }
});

// Função para identificar bandeira
function getCardBrand(cardNumber) {
  const num = cardNumber.replace(/\D/g, '');
  const first = num.charAt(0);
  
  if (first === '4') return 'Visa';
  if (first === '5') return 'Master';
  if (first === '3') return 'Amex';
  return 'Visa';
}

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Backend rodando: http://localhost:${PORT}`);
  console.log(`💡 Teste: http://localhost:${PORT}/`);
});