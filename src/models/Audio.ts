import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('audios')
@Index('idx_audioId', ['audioId'])
export class Audio {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  audioId!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

