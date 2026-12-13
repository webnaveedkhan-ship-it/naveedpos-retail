import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import OrdersPage from '../OrdersPage';
import ExpensesPage from '../ExpensesPage';
import { Receipt, Wallet } from 'lucide-react';

const SalesAndExpenses = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'expenses' ? 'expenses' : 'invoices';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(searchParams.get('tab') === 'expenses' ? 'expenses' : 'invoices');
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 min-w-0">
      {/* Top Tab Bar for Sales & Expenses */}
      <div className="p-2.5 sm:px-6 sm:pt-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex-shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => handleTabChange('invoices')}
            className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 min-h-[40px] ${
              activeTab === 'invoices'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Receipt className="w-4 h-4 flex-shrink-0" />
            <span>Sales Invoices &amp; Receipts</span>
          </button>

          <button
            onClick={() => handleTabChange('expenses')}
            className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 min-h-[40px] ${
              activeTab === 'expenses'
                ? 'bg-brand-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wallet className="w-4 h-4 flex-shrink-0" />
            <span>Daily Shop Expenses (Hisaab)</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 flex overflow-hidden min-w-0">
        {activeTab === 'invoices' ? <OrdersPage /> : <ExpensesPage />}
      </div>
    </div>
  );
};

export default SalesAndExpenses;
