import { Brand } from './HeaderView';
import React from 'react';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.svg';

interface LogoIconProps {
  className?: string;
  asBrand?: boolean;
  onClick?: () => void;
}

const getLogoClassName = (className?: string) => `${className ?? ''} select-none`;

const LogoIcon: React.FC<LogoIconProps> = ({ className, asBrand = false, onClick }) => {
  const { t } = useTranslation(['homepage', 'common']);
  const fullName = t('homepage:brand.fullName');
  const shortName = t('homepage:brand.shortName');
  const backHome = t('common:button.backHome');

  const image = (
    <img
      src={logo}
      alt="Logo"
      className={getLogoClassName(className)}
      draggable={false}
      onDragStart={(event) => event.preventDefault()}
    />
  );

  if (!asBrand) {
    return image;
  }

  return <Brand logo={logo} fullName={fullName} shortName={shortName} backHome={backHome} onClick={onClick} />;
};

export default LogoIcon;
